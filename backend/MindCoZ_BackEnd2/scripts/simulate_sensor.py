import argparse
import getpass
import json
import os
import urllib.request


def main():
    parser = argparse.ArgumentParser(
        description="Send a simulated sensor reading to the MindCoZ backend.",
    )
    parser.add_argument(
        "--url",
        default="http://127.0.0.1:8000/api/sensor",
        help="Sensor ingestion URL.",
    )
    parser.add_argument("--heart-rate", type=float, default=72)
    parser.add_argument("--spo2", type=float, default=98)
    args = parser.parse_args()

    raw_token = os.environ.get("MINDCOZ_DEVICE_TOKEN")
    if not raw_token:
        raw_token = getpass.getpass(
            "Enter the admin-provisioned robot device token: "
        )
    if not raw_token:
        raise SystemExit("A device token is required.")

    payload = json.dumps({
        "heart_rate": args.heart_rate,
        "spo2": args.spo2,
        "source": "simulated",
    }).encode("utf-8")
    request = urllib.request.Request(
        args.url,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {raw_token}",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=20) as response:
        body = json.loads(response.read().decode("utf-8"))

    reading = body.get("reading")
    safe_output = {
        "status": body.get("status"),
        "auth_path": body.get("auth_path"),
        "heart_rate": reading.get("heart_rate") if isinstance(reading, dict) else None,
        "spo2": reading.get("spo2") if isinstance(reading, dict) else None,
        "source": "simulated",
        "hardware_verified": False,
        "stale": reading.get("stale") if isinstance(reading, dict) else None,
        "age_seconds": reading.get("age_seconds") if isinstance(reading, dict) else None,
    }
    print(json.dumps(safe_output, ensure_ascii=False))


if __name__ == "__main__":
    main()
