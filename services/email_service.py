import os
import smtplib
from email.mime.text import MIMEText

from services.config_service import global_config

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")


def send_email(subject: str, body: str, to_email: str):
    if not (SMTP_USER and SMTP_PASSWORD):
        raise RuntimeError("SMTP credentials are not configured")

    cfg = global_config.get()
    template = cfg.get("email_template", "{company_name}\n\n{body}")
    content = template.format(company_name=cfg.get("company_name", "SR Manager"), body=body)

    msg = MIMEText(content)
    msg["Subject"] = subject
    msg["From"] = SMTP_USER
    msg["To"] = to_email

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=20) as smtp:
        smtp.starttls()
        smtp.login(SMTP_USER, SMTP_PASSWORD)
        smtp.sendmail(SMTP_USER, [to_email], msg.as_string())
