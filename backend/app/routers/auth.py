import random
import re
import secrets
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..auth import (
    create_access_token,
    create_notification,
    get_current_user,
    hash_password,
    verify_password,
)
from ..database import get_db
from ..email_utils import send_otp_email
from ..models import Batch, Course, EmailOTP, LoginHistory, RegistrationLink, Student, User
from ..security import check_rate_limit, clear_rate_limit, sanitize_text, validate_password_strength

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    identifier: str  # email, phone, or student_code
    password: str
    remember_me: bool = False
    otp_code: Optional[str] = None


class SendOtpRequest(BaseModel):
    email: str
    purpose: str = "register"


class RegisterRequest(BaseModel):
    full_name: str
    phone: str
    email: str
    otp_code: str
    gender: Optional[str] = None
    date_of_birth: Optional[str] = None
    present_address: Optional[str] = None
    emergency_contact: Optional[str] = None
    profile_picture: Optional[str] = None
    course_id: Optional[int] = None
    batch_id: Optional[int] = None
    password: str
    confirm_password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class ForgotPasswordRequest(BaseModel):
    identifier: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


def _next_student_code(db: Session) -> str:
    year = datetime.utcnow().year
    count = db.query(Student).count() + 1
    while True:
        code = f"STU-{year}-{count:04d}"
        if not db.query(Student).filter(Student.student_code == code).first():
            return code
        count += 1


@router.get("/public-academics")
def get_public_academics(db: Session = Depends(get_db)):
    courses = db.query(Course).filter(Course.status == "active").order_by(Course.id.asc()).all()
    batches = db.query(Batch).filter(Batch.status == "active").order_by(Batch.id.asc()).all()
    return {
        "courses": [{"id": c.id, "name": c.name} for c in courses],
        "batches": [
            {
                "id": b.id,
                "name": b.name,
                "batch_number": b.batch_number,
                "course_id": b.course_id,
            }
            for b in batches
        ],
    }


@router.get("/registration-link/{slug}")
def get_registration_link_info(slug: str, db: Session = Depends(get_db)):
    link = db.query(RegistrationLink).filter(RegistrationLink.slug == slug).first()
    if not link:
        raise HTTPException(status_code=404, detail="রেজিস্ট্রেশন লিংক পাওয়া যায়নি")
    if not link.is_active:
        raise HTTPException(status_code=400, detail="এই রেজিস্ট্রেশন লিংকটি নিষ্ক্রিয় করা হয়েছে")
    if link.expires_at and link.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="এই রেজিস্ট্রেশন লিংকের মেয়াদ শেষ হয়ে গেছে")
    if link.max_registrations and link.registration_count >= link.max_registrations:
        raise HTTPException(status_code=400, detail="এই ব্যাচের আসন সংখ্যা পূর্ণ হয়ে গেছে")

    batch = link.batch
    course = batch.course if batch else None
    lab = batch.lab if batch else None
    return {
        "slug": link.slug,
        "batch_id": batch.id,
        "batch_name": batch.name,
        "batch_number": batch.batch_number,
        "course_id": course.id if course else None,
        "course_name": course.name if course else "",
        "lab_name": lab.name if lab else None,
        "max_registrations": link.max_registrations,
        "registration_count": link.registration_count,
    }


BD_PHONE_REGEX = re.compile(r"^01[3-9]\d{8}$")


def _validate_bd_phone(value: str, label: str = "ফোন নম্বর"):
    cleaned = (value or "").strip()
    if not BD_PHONE_REGEX.match(cleaned):
        raise HTTPException(
            status_code=400,
            detail=f"সঠিক বাংলাদেশি ১১ ডিজিটের {label} দিন (যেমন: 013, 014, 015, 016, 017, 018, 019 দিয়ে শুরু)",
        )
    return cleaned


def _create_and_send_otp(db: Session, email: str, purpose: str) -> Optional[str]:
    clean_email = email.strip().lower()
    # Invalidate previous unused OTPs for same email & purpose
    db.query(EmailOTP).filter(
        EmailOTP.email == clean_email,
        EmailOTP.purpose == purpose,
        EmailOTP.is_used == False,
    ).update({"is_used": True})

    code = f"{random.randint(100000, 999999)}"
    otp = EmailOTP(
        email=clean_email,
        otp_code=code,
        purpose=purpose,
        expires_at=datetime.utcnow() + timedelta(minutes=10),
    )
    db.add(otp)
    db.commit()
    _, dev_otp = send_otp_email(clean_email, code, purpose)
    return dev_otp


def _verify_otp(db: Session, email: str, otp_code: str, purpose: str):
    clean_email = email.strip().lower()
    otp = (
        db.query(EmailOTP)
        .filter(
            EmailOTP.email == clean_email,
            EmailOTP.otp_code == otp_code.strip(),
            EmailOTP.purpose == purpose,
            EmailOTP.is_used == False,
        )
        .order_by(EmailOTP.id.desc())
        .first()
    )
    if not otp or otp.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="অবৈধ বা মেয়াদোত্তীর্ণ Email OTP কোড")
    otp.is_used = True


@router.post("/send-otp")
def send_otp(payload: SendOtpRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    email = payload.email.strip().lower()
    check_rate_limit(
        f"otp:{ip}:{email}",
        max_requests=4,
        window_seconds=300,
        error_msg="অতিরিক্ত OTP অনুরোধ করা হয়েছে। ৫ মিনিট পর আবার চেষ্টা করুন।",
    )
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="সঠিক ইমেইল ঠিকানা দিন")
    if payload.purpose == "register" and db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট তৈরি করা হয়েছে")
    dev_otp = _create_and_send_otp(db, email, payload.purpose)
    res = {"message": f"{email}-এ ৬ ডিজিটের OTP কোড পাঠানো হয়েছে"}
    if dev_otp:
        res["dev_otp"] = dev_otp
    return res


@router.post("/register/{slug}")
def register_student(slug: str, payload: RegisterRequest, db: Session = Depends(get_db)):
    phone_clean = _validate_bd_phone(payload.phone, "ফোন নম্বর")
    emergency_clean = None
    if payload.emergency_contact and payload.emergency_contact.strip():
        emergency_clean = _validate_bd_phone(payload.emergency_contact, "জরুরি যোগাযোগ নম্বর")

    email_clean = payload.email.strip().lower()
    if "@" not in email_clean or "." not in email_clean:
        raise HTTPException(status_code=400, detail="সঠিক ইমেইল ঠিকানা দেওয়া আবশ্যক")

    _verify_otp(db, email_clean, payload.otp_code, "register")

    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি")
    validate_password_strength(payload.password)

    link = db.query(RegistrationLink).filter(RegistrationLink.slug == slug).first()
    if not link or not link.is_active:
        raise HTTPException(status_code=400, detail="রেজিস্ট্রেশন লিংকটি সক্রিয় নয়")
    if link.expires_at and link.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="রেজিস্ট্রেশন লিংকের মেয়াদ শেষ")
    if link.max_registrations and link.registration_count >= link.max_registrations:
        raise HTTPException(status_code=400, detail="এই ব্যাচের নিবন্ধন সীমা পূর্ণ হয়েছে")

    if db.query(User).filter(User.phone == phone_clean).first():
        raise HTTPException(status_code=400, detail="এই ফোন নম্বর দিয়ে আগেই অ্যাকাউন্ট তৈরি করা হয়েছে")
    if db.query(User).filter(User.email == email_clean).first():
        raise HTTPException(status_code=400, detail="এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট তৈরি করা হয়েছে")

    batch = link.batch
    if payload.batch_id:
        selected_batch = db.query(Batch).filter(Batch.id == payload.batch_id).first()
        if selected_batch:
            batch = selected_batch
    selected_course_id = payload.course_id or batch.course_id
    student_code = _next_student_code(db)

    full_name_clean = sanitize_text(payload.full_name) or payload.full_name
    address_clean = sanitize_text(payload.present_address)

    user = User(
        branch_id=link.branch_id,
        email=email_clean,
        phone=phone_clean,
        username=student_code,
        password_hash=hash_password(payload.password),
        role="student",
        full_name=full_name_clean,
        is_active=False,  # Pending admin approval
        email_verified=True,
    )
    db.add(user)
    db.flush()

    dob = None
    if payload.date_of_birth:
        try:
            dob = datetime.strptime(payload.date_of_birth, "%Y-%m-%d").date()
        except ValueError:
            pass

    student = Student(
        branch_id=link.branch_id,
        user_id=user.id,
        student_code=student_code,
        full_name=full_name_clean,
        phone=phone_clean,
        email=email_clean,
        gender=payload.gender,
        date_of_birth=dob,
        present_address=address_clean,
        emergency_contact=emergency_clean,
        profile_picture=payload.profile_picture,
        approval_status="pending",
        account_status="inactive",
        course_id=selected_course_id,
        batch_id=batch.id,
        lab_id=batch.lab_id,
        registration_link_id=link.id,
    )
    db.add(student)
    link.registration_count += 1

    create_notification(
        db,
        title="নতুন শিক্ষার্থী নিবন্ধন",
        message=f"{payload.full_name} ({student_code}) {batch.name}-এ নিবন্ধন করেছেন। অনুমোদনের জন্য অপেক্ষমাণ।",
        target_role="admin",
        branch_id=link.branch_id,
    )
    db.commit()

    return {
        "message": "নিবন্ধন সফল হয়েছে! অ্যাডমিন অনুমোদনের পর আপনি লগইন করতে পারবেন।",
        "student_code": student_code,
        "approval_status": "pending",
    }


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    ip = request.client.host if request.client else "unknown"
    rate_key = f"login:{ip}:{ident.lower()}"
    check_rate_limit(
        rate_key,
        max_requests=8,
        window_seconds=900,
        error_msg="অতিরিক্ত ভুল লগইন চেষ্টা করা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।",
    )

    user = (
        db.query(User)
        .filter(or_(User.email == ident, User.phone == ident, User.username == ident))
        .first()
    )
    if not user:
        st = db.query(Student).filter(Student.student_code == ident).first()
        if st:
            user = st.user

    if not user or not verify_password(payload.password, user.password_hash):
        db.add(LoginHistory(user_id=user.id if user else None, identifier=ident, ip_address=ip, success=False))
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="ভুল তথ্য বা পাসওয়ার্ড")

    if user.role == "student":
        if user.student and user.student.approval_status == "pending":
            raise HTTPException(status_code=403, detail="আপনার নিবন্ধন এখনো অ্যাডমিন কর্তৃক অনুমোদিত হয়নি")
        if user.student and user.student.approval_status == "rejected":
            raise HTTPException(status_code=403, detail="আপনার নিবন্ধন বাতিল করা হয়েছে")
        if not user.is_active or (user.student and user.student.account_status != "active"):
            raise HTTPException(status_code=403, detail="আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="অ্যাকাউন্ট সক্রিয় নয়")

    # Enforce Email OTP on login when user has an email
    if user.email:
        if not payload.otp_code:
            dev_otp = _create_and_send_otp(db, user.email, "login")
            parts = user.email.split("@")
            masked = f"{parts[0][:2]}***@{parts[1]}" if len(parts) == 2 else user.email
            resp = {
                "otp_required": True,
                "email_masked": masked,
                "message": f"আপনার ইমেইলে ({masked}) ৬ ডিজিটের ভেরিফিকেশন OTP পাঠানো হয়েছে",
            }
            if dev_otp:
                resp["dev_otp"] = dev_otp
            return resp
        _verify_otp(db, user.email, payload.otp_code, "login")

    clear_rate_limit(rate_key)
    db.add(LoginHistory(user_id=user.id, identifier=ident, ip_address=ip, success=True))
    db.commit()

    expires = timedelta(days=7) if payload.remember_me else timedelta(hours=24)
    token = create_access_token({"sub": str(user.id), "role": user.role}, expires_delta=expires)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "phone": user.phone,
            "role": user.role,
            "branch_id": user.branch_id,
            "student_code": user.student.student_code if user.student else None,
            "student_id": user.student.id if user.student else None,
        },
    }


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "phone": current_user.phone,
        "role": current_user.role,
        "branch_id": current_user.branch_id,
        "is_active": current_user.is_active,
        "student_code": current_user.student.student_code if current_user.student else None,
        "student_id": current_user.student.id if current_user.student else None,
    }


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="বর্তমান পাসওয়ার্ড সঠিক নয়")
    if len(payload.new_password) < 6:
        raise HTTPException(status_code=400, detail="নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে"}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = db.query(User).filter(or_(User.email == ident, User.phone == ident, User.username == ident)).first()
    if not user:
        return {"message": "যদি অ্যাকাউন্ট থেকে থাকে, তবে রিসেট টোকেন তৈরি হয়েছে।"}
    token = secrets.token_urlsafe(16)
    user.reset_token = token
    user.reset_token_expires = datetime.utcnow() + timedelta(hours=1)
    db.commit()
    return {"message": "পাসওয়ার্ড রিসেট টোকেন তৈরি হয়েছে", "reset_token": token}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == payload.token).first()
    if not user or not user.reset_token_expires or user.reset_token_expires < datetime.utcnow():
        raise HTTPException(status_code=400, detail="অবৈধ বা মেয়াদোত্তীর্ণ রিসেট টোকেন")
    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    return {"message": "পাসওয়ার্ড সফলভাবে রিসেট হয়েছে"}


@router.get("/login-history")
def get_login_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(LoginHistory)
    if current_user.role != "super_admin":
        q = q.filter(LoginHistory.user_id == current_user.id)
    rows = q.order_by(LoginHistory.created_at.desc()).limit(50).all()
    return [
        {
            "id": r.id,
            "identifier": r.identifier,
            "ip_address": r.ip_address,
            "success": r.success,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]
