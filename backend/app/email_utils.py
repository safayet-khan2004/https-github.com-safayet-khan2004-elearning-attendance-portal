import json
import os
import smtplib
import urllib.request
from email.message import EmailMessage
from typing import Optional


def send_otp_email(to_email: str, otp_code: str, purpose: str = "login") -> tuple[bool, Optional[str]]:
    """
    Sends a 6-digit OTP via:
    1. GMAIL_APPS_SCRIPT_URL (HTTPS port 443 - works on Railway free tier)
    2. BREVO_API_KEY (HTTPS port 443 - works on Railway free tier)
    3. Standard SMTP (works locally / VPS where ports 587/465 are open)
    Returns (sent_successfully, dev_otp_fallback).
    """
    subject = (
        "E-learnig & Earning Ltd. — Login Verification OTP"
        if purpose == "login"
        else "E-learnig & Earning Ltd. — Registration Email OTP"
    )
    body = (
        f"আপনার ভেরিফিকেশন OTP কোড হলো: {otp_code}\n\n"
        f"এই কোডটি আগামী ১০ মিনিটের জন্য কার্যকর থাকবে।\n"
        f"— E-learnig & Earning Ltd."
    )

    # 1. Try Google Apps Script HTTPS Webhook (uses your own Gmail over port 443)
    gas_url = os.getenv("GMAIL_APPS_SCRIPT_URL", "").strip()
    if gas_url:
        try:
            payload = json.dumps({"to": to_email, "subject": subject, "body": body}).encode("utf-8")
            req = urllib.request.Request(
                gas_url,
                data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                if 200 <= resp.status < 400:
                    return True, None
        except Exception as exc:
            print(f"[OTP GAS ERROR] Failed sending to {to_email}: {exc}")

    # 2. Try Brevo Transactional Email API over HTTPS port 443
    brevo_key = os.getenv("BREVO_API_KEY", "").strip()
    sender_email = os.getenv("SMTP_FROM", os.getenv("SMTP_USER", "safayetkhan2256@gmail.com")).strip()
    if brevo_key:
        try:
            payload = json.dumps({
                "sender": {"name": "E-learnig & Earning Ltd.", "email": sender_email},
                "to": [{"email": to_email}],
                "subject": subject,
                "textContent": body,
            }).encode("utf-8")
            req = urllib.request.Request(
                "https://api.brevo.com/v3/smtp/email",
                data=payload,
                headers={
                    "api-key": brevo_key,
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                if 200 <= resp.status < 300:
                    return True, None
        except Exception as exc:
            print(f"[OTP BREVO ERROR] Failed sending to {to_email}: {exc}")

    # 3. Fallback to standard SMTP (works on localhost / VPS)
    smtp_host = os.getenv("SMTP_HOST", "").strip()
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "").strip()
    smtp_pass = os.getenv("SMTP_PASS", "").strip()
    smtp_from = os.getenv("SMTP_FROM", smtp_user or "noreply@e-laeltd.local").strip()

    if smtp_host and smtp_user and smtp_pass:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = smtp_from
            msg["To"] = to_email
            msg.set_content(body)

            if smtp_port == 465:
                with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=10) as server:
                    server.login(smtp_user, smtp_pass)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
                    server.starttls()
                    server.login(smtp_user, smtp_pass)
                    server.send_message(msg)
            return True, None
        except Exception as exc:
            print(f"[OTP EMAIL ERROR] Failed sending to {to_email}: {exc}")

    print(f"[EMAIL OTP ({purpose.upper()})] To: {to_email} | OTP: {otp_code}")
    return False, otp_code
