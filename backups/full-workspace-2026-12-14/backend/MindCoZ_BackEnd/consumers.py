import asyncio
import hashlib
import hmac
import json
import uuid
from dataclasses import dataclass

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .models import RobotCommand, RobotDevice


_active_connections = {}
_generation_counter = {}


@dataclass
class ActiveConnection:
    consumer: object
    generation: int

    async def _deliver_pending_commands(self):
        await self.consumer._deliver_pending_commands()


def parse_device_identifier_mapping(value):
    if not isinstance(value, str) or not value.strip():
        return {}
    mapping = {}
    identifiers = set()
    try:
        for item in value.split(","):
            device_pk, identifier = item.strip().split(":", 1)
            device_pk = int(device_pk)
            identifier = identifier.strip()
            if device_pk < 1 or not identifier or device_pk in mapping or identifier in identifiers:
                return {}
            mapping[device_pk] = identifier
            identifiers.add(identifier)
    except (TypeError, ValueError):
        return {}
    return mapping


@database_sync_to_async
def _find_device(raw_token, supplied_device_id):
    if not isinstance(raw_token, str) or not raw_token:
        return None
    mapping = parse_device_identifier_mapping(
        getattr(settings, "MINDCOZ_ROBOT_DEVICE_IDENTIFIERS", "")
    )
    incoming_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    for device in RobotDevice.objects.select_related("user").filter(is_active=True):
        configured_id = mapping.get(device.pk)
        if configured_id is None or not hmac.compare_digest(configured_id, supplied_device_id or ""):
            continue
        if hmac.compare_digest(device.token_hash, incoming_hash):
            return device.pk, device.user_id, configured_id
    return None


async def authenticate_robot_device(raw_token, supplied_device_id):
    match = await _find_device(raw_token, supplied_device_id)
    if match is None:
        return None
    return match


@database_sync_to_async
def _touch_device(device_id):
    return RobotDevice.objects.filter(pk=device_id, is_active=True).update(
        last_seen=timezone.now()
    )


@database_sync_to_async
def _pending_commands(device_id, user_id):
    return list(
        RobotCommand.objects.filter(
            device_id=device_id,
            user_id=user_id,
            device__user_id=user_id,
            device__is_active=True,
            state="pending",
        ).order_by("created_at", "id")
    )


@database_sync_to_async
def _mark_delivered(command_id, device_id, user_id):
    with transaction.atomic():
        command = (
            RobotCommand.objects.select_for_update()
            .filter(
                command_id=command_id,
                device_id=device_id,
                user_id=user_id,
                device__user_id=user_id,
                device__is_active=True,
                state="pending",
            )
            .first()
        )
        if command is None:
            return False
        command.state = "delivered"
        command.delivered_at = timezone.now()
        command.save(update_fields=["state", "delivered_at"])
        return True


@database_sync_to_async
def _accept_ack(command_id, device_id, user_id):
    try:
        parsed_id = uuid.UUID(str(command_id))
    except (TypeError, ValueError, AttributeError):
        return False
    with transaction.atomic():
        command = (
            RobotCommand.objects.select_for_update()
            .filter(
                command_id=parsed_id,
                device_id=device_id,
                user_id=user_id,
                device__user_id=user_id,
                device__is_active=True,
                state="delivered",
            )
            .first()
        )
        if command is None:
            return False
        command.state = "received"
        command.received_at = timezone.now()
        command.save(update_fields=["state", "received_at"])
        return True


class RobotAuthenticationConsumer(AsyncJsonWebsocketConsumer):
    AUTHENTICATION_TIMEOUT_SECONDS = 10

    async def connect(self):
        self.authenticated = False
        self.auth_timed_out = False
        self.device_id = None
        self.user_id = None
        self.device_identifier = None
        self.generation = None
        self.auth_timeout_task = asyncio.create_task(
            self._close_on_authentication_timeout()
        )
        await self.accept()

    async def _close_on_authentication_timeout(self):
        try:
            await asyncio.sleep(self.AUTHENTICATION_TIMEOUT_SECONDS)
            if not self.authenticated:
                self.auth_timed_out = True
                await self.close(code=4401)
        except asyncio.CancelledError:
            raise

    async def _cancel_authentication_timeout(self):
        task = self.auth_timeout_task
        self.auth_timeout_task = None
        if task is not None and task is not asyncio.current_task() and not task.done():
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass

    async def receive_json(self, content, **kwargs):
        if not isinstance(content, dict):
            await self._send_auth_error("invalid_frame")
            return

        if not self.authenticated:
            if content.get("type") != "authenticate":
                await self._send_auth_error("authentication_required")
                return
            await self._authenticate(content)
            return

        if not self._is_current_connection():
            await self.close(code=4409)
            return

        if content.get("type") == "ack":
            await self._handle_ack(content)
            return

        await self.send_json({
            "type": "error",
            "status": "rejected",
            "error": "authentication_complete",
        })

    async def _authenticate(self, content):
        raw_token = content.get("token")
        supplied_device_id = content.get("device_id")
        if not isinstance(raw_token, str) or not isinstance(supplied_device_id, str):
            await self._send_auth_error("invalid_credentials")
            return

        match = await authenticate_robot_device(raw_token, supplied_device_id)
        if self.auth_timed_out or self.scope.get("closed", False):
            return
        if match is None:
            await self._send_auth_error("invalid_credentials")
            await self.close(code=4401)
            return

        device_pk, user_pk, configured_id = match
        if not await _touch_device(device_pk):
            await self._send_auth_error("invalid_credentials")
            await self.close(code=4401)
            return
        if self.auth_timed_out:
            return

        previous = _active_connections.get(device_pk)
        generation = _generation_counter.get(device_pk, 0) + 1
        _generation_counter[device_pk] = generation
        self.device_id = device_pk
        self.user_id = user_pk
        self.device_identifier = configured_id
        self.generation = generation
        self.authenticated = True
        _active_connections[device_pk] = ActiveConnection(self, generation)
        await self._cancel_authentication_timeout()

        if previous is not None and previous.consumer is not self:
            await previous.consumer.close(code=4409)

        await self.send_json({
            "type": "authenticated",
            "status": "success",
            "device_id": configured_id,
        })
        await self._deliver_pending_commands()

    async def _send_auth_error(self, error):
        await self.send_json({
            "type": "auth_error",
            "status": "rejected",
            "error": error,
        })

    def _is_current_connection(self):
        active = _active_connections.get(self.device_id)
        return (
            active is not None
            and active.consumer is self
            and active.generation == self.generation
            and _generation_counter.get(self.device_id) == self.generation
        )

    async def _deliver_pending_commands(self):
        if not self.authenticated or not self._is_current_connection():
            return
        commands = await _pending_commands(self.device_id, self.user_id)
        for command in commands:
            if not self._is_current_connection():
                return
            payload = {
                "type": "command",
                "command_id": str(command.command_id),
                "text": command.text,
                "expression": command.expression,
                "alert": command.alert,
                "lang": command.lang,
            }
            try:
                await self.send(text_data=await self.encode_json(payload))
            except OSError:
                await self.close(code=1011)
                return
            await _mark_delivered(command.command_id, self.device_id, self.user_id)

    async def _handle_ack(self, content):
        if content.get("status") != "received":
            accepted = False
        else:
            accepted = await _accept_ack(
                content.get("command_id"),
                self.device_id,
                self.user_id,
            )

        command_id = content.get("command_id")
        try:
            command_id = str(uuid.UUID(str(command_id))) if accepted else None
        except (TypeError, ValueError, AttributeError):
            command_id = None

        if accepted:
            await self.send_json({
                "type": "ack_result",
                "status": "accepted",
                "command_id": command_id,
            })
        else:
            await self.send_json({
                "type": "ack_result",
                "status": "rejected",
                "error": "invalid_ack",
            })

    async def disconnect(self, close_code):
        await self._cancel_authentication_timeout()
        if self.device_id is not None and self._is_current_connection():
            _active_connections.pop(self.device_id, None)
            _generation_counter.pop(self.device_id, None)
