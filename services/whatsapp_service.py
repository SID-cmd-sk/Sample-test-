import os
from collections import Counter

import requests

from firebase_client import firebase
from services.config_service import global_config

TWILIO_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_FROM = os.getenv("TWILIO_WHATSAPP_FROM", "")


def send_whatsapp_message(message: str):
    cfg = global_config.get()
    to_number = cfg.get("whatsapp_number", "")
    if not (TWILIO_SID and TWILIO_AUTH_TOKEN and TWILIO_FROM and to_number):
        raise RuntimeError("Twilio or WhatsApp configuration is incomplete")

    url = f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/Messages.json"
    payload = {
        "From": TWILIO_FROM,
        "To": f"whatsapp:{to_number}" if not to_number.startswith("whatsapp:") else to_number,
        "Body": message,
    }
    resp = requests.post(url, data=payload, auth=(TWILIO_SID, TWILIO_AUTH_TOKEN), timeout=15)
    if resp.status_code >= 300:
        raise RuntimeError(f"Twilio API error: {resp.text}")


def send_daily_report():
    cfg = global_config.get()
    srs = firebase.get_collection("service_requests")
    counts = Counter(sr.get("status", "unknown") for sr in srs)
    report = "\n".join([f"- {status}: {count}" for status, count in sorted(counts.items())]) or "No SRs found"

    template = cfg.get("whatsapp_template", "{company_name} Daily SR Report\n{report}")
    msg = template.format(company_name=cfg.get("company_name", "SR Manager"), report=report)
    send_whatsapp_message(msg)
