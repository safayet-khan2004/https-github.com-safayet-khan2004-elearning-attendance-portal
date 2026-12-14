import re
import time
from collections import defaultdict
from threading import Lock
from fastapi import HTTPException, status

_lock = Lock()
# key -> list of unix timestamps
_attempts: dict[str, list[float]] = defaultdict(list)


def check_rate_limit(key: str, max_requests: int, window_seconds: int, error_msg: str):
    now = time.time()
    cutoff = now - window_seconds
    with _lock:
        recent = [t for t in _attempts[key] if t > cutoff]
        if len(recent) >= max_requests:
            _attempts[key] = recent
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=error_msg,
            )
        recent.append(now)
        _attempts[key] = recent


def clear_rate_limit(key: str):
    with _lock:
        _attempts.pop(key, None)


def sanitize_text(val: str | None) -> str | None:
    if val is None:
        return None
    # Strip basic HTML angle brackets to prevent stored XSS payloads
    cleaned = re.sub(r"[<>]", "", val).strip()
    return cleaned


def validate_password_strength(password: str):
    if len(password) < 8:
        raise HTTPException(
            status_code=400,
            detail="পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে",
        )
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise HTTPException(
            status_code=400,
            detail="পাসওয়ার্ডে অন্তত একটি ইংরেজি অক্ষর এবং একটি সংখ্যা থাকতে হবে",
        )
