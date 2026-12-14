import os
import smtplib
from email.message import EmailMessage
from typing import Optional


def send_otp_email(to_email: str, otp_code: str, purpose: str = "login") -> tuple[bool, Optional[str]]:
    """
    Sends a 6-digit OTP via SMTP if SMTP_HOST & SMTP_USER & SMTP_PASS are configured.
    Returns (sent_via_smtp, dev_otp_fallback).
    """
    smtp_host = os.getenv("SMTP_HOST", "").strip()
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "").strip()
    smtp_pass = os.getenv("SMTP_PASS", "").strip()
    smtp_from = os.getenv("SMTP_FROM", smtp_user or "noreply@e-laeltd.local").strip()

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

    if smtp_host and smtp_user and smtp_pass:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = smtp_from
            msg["To"] = to_email
            msg.set_content(body)

            with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
                server.starttls()
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
            return True, None
        except Exception as exc:
            print(f"[OTP EMAIL ERROR] Failed sending to {to_email}: {exc}")

    print(f"[EMAIL OTP ({purpose.upper()})] To: {to_email} | OTP: {otp_code}")
    return False, otp_code
