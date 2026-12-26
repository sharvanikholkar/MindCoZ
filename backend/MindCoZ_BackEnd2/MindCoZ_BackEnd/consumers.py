import asyncio
import hashlib
import hmac
import json
import logging
from uuid import UUID

from asgiref.sync import sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.conf import settings
from django.utils import timezone

from .models import RobotCommand, RobotDevice


logger = logging.getLogger(__name__)
_registry_lock = asyncio.Lock()
_active_connections = {}
_generation_counter = {}


def parse_device_identifier_mapping(raw_mapping):
    mapping = {}
    if not isinstance(raw_mapping, str) or not raw_mapping.strip():
        return mapping

    for item in raw_mapping.split(","):
        item = item.strip()
        if not item:
            return {}
        if ":" not in item:
            return {}
        device_id_text, protocol_identifier = item.split(":", 1)
        device_id_text = device_id_text.strip()
        protocol_identifier = protocol_identifier.strip()
        if not device_id_text.isdigit() or not protocol_identifier:
            return {}
        device_id = int(device_id_text)
        if device_id in mapping:
            return {}
        if protocol_identifier in mapping.values():
            return {}
        mapping[device_id] = protocol_identifier
    return mapping


@sync_to_async
def authenticate_robot_device(raw_token, supplied_device_id):
    incoming_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    candidates = list(
        RobotDevice.objects.filter(is_active=True).only(
            "id",
            "user_id",
            "token_hash",
            "is_active",
            "last_seen",
        )
    )

    matches = [
        device
        for device in candidates
        if hmac.compare_digest(device.token_hash, incoming_hash)
    ]
    if len(matches) != 1:
        return None

    device = matches[0]
    mapping = parse_device_identifier_mapping(
        getattr(settings, "MINDCOZ_ROBOT_DEVICE_IDENTIFIERS", "")
    )
    if mapping.get(device.pk) != supplied_device_id:
        return None

    device.last_seen = timezone.now()
    device.save(update_fields=["last_seen"])
    return device


@sync_to_async
def get_pending_robot_commands(device_id, user_id):
    return list(
        RobotCommand.objects.filter(
            device_id=device_id,
            user_id=user_id,
            device__user_id=user_id,
            device__is_active=True,
            state="pending",
        )
        .order_by("created_at", "id")
        .values("command_id", "text", "expression", "alert", "lang")
    )


@sync_to_async
def is_active_robot_device(device_id, user_id):
    return RobotDevice.objects.filter(
        pk=device_id,
        user_id=user_id,
        is_active=True,
    ).exists()


@sync_to_async
def mark_robot_command_delivered(command_id, device_id, user_id, delivered_at):
    return RobotCommand.objects.filter(
        command_id=command_id,
        device_id=device_id,
        user_id=user_id,
        device__user_id=user_id,
        state="pending",
    ).update(state="delivered", delivered_at=delivered_at)


@sync_to_async
def acknowledge_delivered_robot_command(command_id, device_id, user_id, received_at):
    updated = RobotCommand.objects.filter(
        command_id=command_id,
        device_id=device_id,
        user_id=user_id,
        device__user_id=user_id,
        device__is_active=True,
        state="delivered",
    ).update(state="received", received_at=received_at)
    return updated == 1


class RobotAuthenticationConsumer(AsyncWebsocketConsumer):
    AUTHENTICATION_TIMEOUT_SECONDS = 10

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.authenticated = False
        self.device = None
        self.generation = None
        self.auth_timeout_task = None
        self.authentication_expired = False

    async def connect(self):
        await self.accept()
        self.auth_timeout_task = asyncio.create_task(
            self._authentication_timeout()
        )

    async def _authentication_timeout(self):
        try:
            await asyncio.sleep(self.AUTHENTICATION_TIMEOUT_SECONDS)
            if not self.authenticated:
                self.authentication_expired = True
                await self.close(code=4408)
        except asyncio.CancelledError:
            return

    async def receive(self, text_data=None, bytes_data=None):
        if self.authentication_expired:
            await self.close(code=4408)
            return
        if self.authenticated:
            if not await self._is_current_generation():
                await self.close(code=4409)
                return
        if bytes_data is not None:
            await self._send_auth_error("invalid_frame")
            return
        try:
            payload = json.loads(text_data)
        except (json.JSONDecodeError, TypeError):
            await self._send_auth_error("invalid_json")
            return

        if not isinstance(payload, dict):
            await self._send_auth_error("invalid_frame")
            return

        if not self.authenticated:
            await self._authenticate(payload)
            return

        if payload.get("type") == "ack":
            await self._handle_ack(payload)
            return

        await self._send_auth_error("authentication_complete")

    async def _authenticate(self, payload):
        if self.authentication_expired:
            await self.close(code=4408)
            return
        if payload.get("type") != "authenticate":
            await self._send_auth_error("authentication_required")
            return

        device_id = payload.get("device_id")
        raw_token = payload.get("token")
        if not isinstance(device_id, str) or not device_id.strip():
            await self._send_auth_error("invalid_device_id")
            return
        if not isinstance(raw_token, str) or not raw_token:
            await self._send_auth_error("invalid_token")
            return

        device = await authenticate_robot_device(raw_token, device_id)
        if self.authentication_expired:
            await self.close(code=4408)
            return
        if device is None:
            await self._send_auth_error("invalid_device_or_token")
            return

        old_consumer = None
        async with _registry_lock:
            if self.authentication_expired:
                old_consumer = None
            else:
                current = _generation_counter.get(device.pk, 0)
                new_generation = current + 1
                _generation_counter[device.pk] = new_generation
                old_consumer = _active_connections.get(device.pk)
                self.device = device
                self.generation = new_generation
                self.authenticated = True
                _active_connections[device.pk] = self
        if self.authentication_expired or not self.authenticated:
            await self.close(code=4408)
            return

        await self._cancel_authentication_timeout()

        sent = await self._send_if_current(text_data=json.dumps({
            "type": "authenticated",
            "status": "success",
            "device_id": device_id,
        }))
        if not sent:
            await self.close(code=4409)
            return

        if old_consumer is not None and old_consumer is not self:
            await old_consumer.close(code=4001)

        await self._deliver_pending_commands()

    async def _handle_ack(self, payload):
        raw_command_id = payload.get("command_id")
        try:
            command_id = UUID(raw_command_id) if isinstance(raw_command_id, str) else None
        except ValueError:
            command_id = None

        accepted = False
        stale = False
        async with _registry_lock:
            if not await self._is_current_generation_without_lock():
                stale = True
            elif command_id is not None and payload.get("status") == "received":
                accepted = await acknowledge_delivered_robot_command(
                    command_id,
                    self.device.pk,
                    self.device.user_id,
                    timezone.now(),
                )

        if stale:
            await self.close(code=4409)
            return

        if accepted:
            result = {
                "type": "ack_result",
                "status": "accepted",
                "command_id": str(command_id),
            }
        else:
            result = {
                "type": "ack_result",
                "status": "rejected",
                "error": "invalid_ack",
            }
        await self._send_if_current(text_data=json.dumps(result))

    async def _deliver_pending_commands(self):
        if not await self._is_current_generation():
            return

        pending_commands = await get_pending_robot_commands(
            self.device.pk,
            self.device.user_id,
        )
        for command in pending_commands:
            if not await is_active_robot_device(
                self.device.pk,
                self.device.user_id,
            ):
                return

            message = json.dumps({
                "type": "command",
                "command_id": str(command["command_id"]),
                "text": command["text"],
                "expression": command["expression"],
                "alert": command["alert"],
                "lang": command["lang"],
            })
            try:
                sent = await self._send_if_current(text_data=message)
            except OSError:
                logger.warning(
                    "WebSocket send failed for robot command %s on device %s",
                    command["command_id"],
                    self.device.pk,
                    exc_info=True,
                )
                try:
                    await self.close(code=1011)
                except OSError:
                    logger.debug(
                        "WebSocket close failed after robot command send failure",
                        exc_info=True,
                    )
                return
            if not sent:
                return

            delivered_at = timezone.now()
            updated = await mark_robot_command_delivered(
                command["command_id"],
                self.device.pk,
                self.device.user_id,
                delivered_at,
            )
            if updated != 1:
                logger.error(
                    "Robot command %s was sent but its delivery state was not updated",
                    command["command_id"],
                )

    async def _cancel_authentication_timeout(self):
        if self.auth_timeout_task is not None:
            self.auth_timeout_task.cancel()
            try:
                await self.auth_timeout_task
            except asyncio.CancelledError:
                pass
            self.auth_timeout_task = None

    async def _send_auth_error(self, error):
        if self.authenticated:
            await self._send_if_current(text_data=json.dumps({
                "type": "auth_error",
                "status": "rejected",
                "error": error,
            }))
            return
        await self.send(text_data=json.dumps({
            "type": "auth_error",
            "status": "rejected",
            "error": error,
        }))

    async def _send_if_current(self, text_data):
        async with _registry_lock:
            if not await self._is_current_generation_without_lock():
                return False
            await self.send(text_data=text_data)
            return True

    async def _is_current_generation_without_lock(self):
        if not self.authenticated or self.device is None or self.generation is None:
            return False
        return (
            _active_connections.get(self.device.pk) is self
            and _generation_counter.get(self.device.pk) == self.generation
        )

    async def _is_current_generation(self):
        if not self.authenticated or self.device is None or self.generation is None:
            return False
        async with _registry_lock:
            return (
                _active_connections.get(self.device.pk) is self
                and _generation_counter.get(self.device.pk) == self.generation
            )

    async def disconnect(self, code):
        await self._cancel_authentication_timeout()
        if self.authenticated and self.device is not None:
            async with _registry_lock:
                current = _active_connections.get(self.device.pk)
                if (
                    current is self
                    and _generation_counter.get(self.device.pk) == self.generation
                ):
                    _active_connections.pop(self.device.pk, None)
