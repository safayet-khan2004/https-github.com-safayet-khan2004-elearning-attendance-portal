import json
from datetime import datetime, timedelta
from typing import Optional

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .config import ACCESS_TOKEN_EXPIRE_MINUTES, ALGORITHM, SECRET_KEY
from .database import get_db
from .models import AdminActivityLog, Notification, User

security = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="লগইন করা প্রয়োজন")
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub"))
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="অবৈধ বা মেয়াদোত্তীর্ণ টোকেন")

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="অ্যাকাউন্ট সক্রিয় নয়")
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in ("super_admin", "admin", "trainer"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="অ্যাডমিন অনুমতি প্রয়োজন")
    return current_user


def require_super_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "super_admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="সুপার অ্যাডমিন অনুমতি প্রয়োজন")
    return current_user


def has_permission(user: User, perm: str) -> bool:
    if user.role == "super_admin":
        return True
    if user.role not in ("admin", "trainer"):
        return False
    if not user.permissions_json:
        return True  # Default full admin/trainer permissions unless restricted
    try:
        perms = json.loads(user.permissions_json)
        return bool(perms.get(perm, True))
    except Exception:
        return True


def log_admin_activity(
    db: Session,
    admin_id: int,
    action: str,
    entity_type: str,
    entity_id: Optional[int] = None,
    details: Optional[str] = None,
    branch_id: int = 1,
):
    entry = AdminActivityLog(
        branch_id=branch_id,
        admin_id=admin_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
    )
    db.add(entry)


def create_notification(
    db: Session,
    title: str,
    message: str,
    user_id: Optional[int] = None,
    target_role: Optional[str] = None,
    channel: str = "web",
    branch_id: int = 1,
):
    notif = Notification(
        branch_id=branch_id,
        user_id=user_id,
        target_role=target_role,
        title=title,
        message=message,
        channel=channel,
    )
    db.add(notif)
