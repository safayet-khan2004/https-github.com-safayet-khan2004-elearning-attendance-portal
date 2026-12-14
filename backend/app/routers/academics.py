import json
import secrets
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..auth import hash_password, log_admin_activity, require_admin, require_super_admin
from ..database import get_db
from ..models import Batch, Course, Lab, RegistrationLink, Student, User
from ..security import sanitize_text, validate_password_strength

router = APIRouter(prefix="/api/academics", tags=["Academics"])


# --- Schemas ---
class CourseCreate(BaseModel):
    name: str
    description: Optional[str] = None
    duration: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    trainer_id: Optional[int] = None
    status: str = "active"


class LabCreate(BaseModel):
    name: str
    lab_number: str
    capacity: int = 30
    trainer_id: Optional[int] = None
    status: str = "active"


class BatchCreate(BaseModel):
    course_id: Optional[int] = None
    name: str
    batch_number: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    trainer_id: Optional[int] = None
    lab_id: Optional[int] = None
    max_students: Optional[int] = None
    morning_start_time: str = "09:00"
    afternoon_start_time: str = "14:00"
    late_threshold_minutes: int = 15
    status: str = "active"


class RegistrationLinkCreate(BaseModel):
    batch_id: int
    slug: Optional[str] = None
    expires_at: Optional[str] = None
    max_registrations: Optional[int] = None
    is_active: bool = True


class AdminUserCreate(BaseModel):
    full_name: Optional[str] = None
    email: str
    phone: Optional[str] = None
    password: str
    role: str = "admin"  # simple admin or trainer
    permissions: Optional[dict] = None


def _parse_date(val: Optional[str]):
    if not val:
        return None
    try:
        return datetime.strptime(val[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


# --- Courses ---
@router.get("/courses")
def list_courses(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    courses = db.query(Course).order_by(Course.id.desc()).all()
    result = []
    for c in courses:
        student_count = db.query(Student).filter(Student.course_id == c.id).count()
        batch_count = db.query(Batch).filter(Batch.course_id == c.id).count()
        result.append({
            "id": c.id,
            "name": c.name,
            "description": c.description,
            "duration": c.duration,
            "start_date": c.start_date.isoformat() if c.start_date else None,
            "end_date": c.end_date.isoformat() if c.end_date else None,
            "trainer_id": c.trainer_id,
            "trainer_name": c.trainer.full_name if c.trainer else None,
            "status": c.status,
            "total_students": student_count,
            "total_batches": batch_count,
        })
    return result


@router.post("/courses")
def create_course(payload: CourseCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    c = Course(
        branch_id=admin.branch_id,
        name=payload.name,
        description=payload.description,
        duration=payload.duration,
        start_date=_parse_date(payload.start_date),
        end_date=_parse_date(payload.end_date),
        trainer_id=payload.trainer_id,
        status=payload.status,
    )
    db.add(c)
    db.flush()
    log_admin_activity(db, admin.id, "CREATE_COURSE", "course", c.id, f"কোর্স তৈরি: {c.name}", admin.branch_id)
    db.commit()
    return {"id": c.id, "name": c.name, "message": "কোর্স সফলভাবে তৈরি হয়েছে"}


@router.put("/courses/{course_id}")
def update_course(course_id: int, payload: CourseCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    c = db.query(Course).filter(Course.id == course_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="কোর্স পাওয়া যায়নি")
    c.name = payload.name
    c.description = payload.description
    c.duration = payload.duration
    c.start_date = _parse_date(payload.start_date)
    c.end_date = _parse_date(payload.end_date)
    c.trainer_id = payload.trainer_id
    c.status = payload.status
    log_admin_activity(db, admin.id, "UPDATE_COURSE", "course", c.id, f"কোর্স আপডেট: {c.name}", admin.branch_id)
    db.commit()
    return {"message": "কোর্স আপডেট হয়েছে"}


@router.delete("/courses/{course_id}")
def delete_course(course_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    c = db.query(Course).filter(Course.id == course_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="কোর্স পাওয়া যায়নি")
    if db.query(Batch).filter(Batch.course_id == course_id).first():
        raise HTTPException(status_code=400, detail="এই কোর্সের অধীনে ব্যাচ রয়েছে, আগে ব্যাচ সরান")
    db.delete(c)
    log_admin_activity(db, admin.id, "DELETE_COURSE", "course", course_id, f"কোর্স মুছে ফেলা হয়েছে: {c.name}", admin.branch_id)
    db.commit()
    return {"message": "কোর্স মুছে ফেলা হয়েছে"}


# --- Labs ---
@router.get("/labs")
def list_labs(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    labs = db.query(Lab).order_by(Lab.id.desc()).all()
    result = []
    for l in labs:
        student_count = db.query(Student).filter(Student.lab_id == l.id).count()
        batches = db.query(Batch).filter(Batch.lab_id == l.id).all()
        result.append({
            "id": l.id,
            "name": l.name,
            "lab_number": l.lab_number,
            "capacity": l.capacity,
            "trainer_id": l.trainer_id,
            "trainer_name": l.trainer.full_name if l.trainer else None,
            "status": l.status,
            "total_students": student_count,
            "assigned_batches": [b.name for b in batches],
        })
    return result


@router.post("/labs")
def create_lab(payload: LabCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    l = Lab(
        branch_id=admin.branch_id,
        name=payload.name,
        lab_number=payload.lab_number,
        capacity=payload.capacity,
        trainer_id=payload.trainer_id,
        status=payload.status,
    )
    db.add(l)
    db.flush()
    log_admin_activity(db, admin.id, "CREATE_LAB", "lab", l.id, f"ল্যাব তৈরি: {l.name}", admin.branch_id)
    db.commit()
    return {"id": l.id, "name": l.name, "message": "ল্যাব সফলভাবে তৈরি হয়েছে"}


@router.put("/labs/{lab_id}")
def update_lab(lab_id: int, payload: LabCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    l = db.query(Lab).filter(Lab.id == lab_id).first()
    if not l:
        raise HTTPException(status_code=404, detail="ল্যাব পাওয়া যায়নি")
    l.name = payload.name
    l.lab_number = payload.lab_number
    l.capacity = payload.capacity
    l.trainer_id = payload.trainer_id
    l.status = payload.status
    log_admin_activity(db, admin.id, "UPDATE_LAB", "lab", l.id, f"ল্যাব আপডেট: {l.name}", admin.branch_id)
    db.commit()
    return {"message": "ল্যাব আপডেট হয়েছে"}


@router.delete("/labs/{lab_id}")
def delete_lab(lab_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    l = db.query(Lab).filter(Lab.id == lab_id).first()
    if not l:
        raise HTTPException(status_code=404, detail="ল্যাব পাওয়া যায়নি")
    db.delete(l)
    log_admin_activity(db, admin.id, "DELETE_LAB", "lab", lab_id, f"ল্যাব মুছে ফেলা হয়েছে: {l.name}", admin.branch_id)
    db.commit()
    return {"message": "ল্যাব মুছে ফেলা হয়েছে"}


# --- Batches ---
@router.get("/batches")
def list_batches(course_id: Optional[int] = None, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    q = db.query(Batch)
    if course_id:
        q = q.filter(Batch.course_id == course_id)
    batches = q.order_by(Batch.id.desc()).all()
    result = []
    for b in batches:
        student_count = db.query(Student).filter(Student.batch_id == b.id).count()
        links = db.query(RegistrationLink).filter(RegistrationLink.batch_id == b.id).all()
        result.append({
            "id": b.id,
            "course_id": b.course_id,
            "course_name": b.course.name if b.course else None,
            "name": b.name,
            "batch_number": b.batch_number,
            "start_date": b.start_date.isoformat() if b.start_date else None,
            "end_date": b.end_date.isoformat() if b.end_date else None,
            "trainer_id": b.trainer_id,
            "trainer_name": b.trainer.full_name if b.trainer else None,
            "lab_id": b.lab_id,
            "lab_name": b.lab.name if b.lab else None,
            "morning_start_time": b.morning_start_time,
            "afternoon_start_time": b.afternoon_start_time,
            "late_threshold_minutes": b.late_threshold_minutes,
            "status": b.status,
            "total_students": student_count,
            "registration_links": [
                {
                    "id": ln.id,
                    "slug": ln.slug,
                    "is_active": ln.is_active,
                    "expires_at": ln.expires_at.isoformat() if ln.expires_at else None,
                    "max_registrations": ln.max_registrations,
                    "registration_count": ln.registration_count,
                }
                for ln in links
            ],
        })
    return result


@router.post("/batches")
def create_batch(payload: BatchCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    course_id = payload.course_id
    if not course_id:
        first_course = db.query(Course).order_by(Course.id.asc()).first()
        if not first_course:
            first_course = Course(branch_id=admin.branch_id, name="General Course", status="active")
            db.add(first_course)
            db.flush()
        course_id = first_course.id

    batch_number = (payload.batch_number or f"BATCH-{db.query(Batch).count() + 1:02d}").strip()

    b = Batch(
        branch_id=admin.branch_id,
        course_id=course_id,
        name=payload.name,
        batch_number=batch_number,
        start_date=_parse_date(payload.start_date),
        end_date=_parse_date(payload.end_date),
        trainer_id=payload.trainer_id,
        lab_id=payload.lab_id,
        morning_start_time=payload.morning_start_time,
        afternoon_start_time=payload.afternoon_start_time,
        late_threshold_minutes=payload.late_threshold_minutes,
        status=payload.status,
    )
    db.add(b)
    db.flush()
    # Auto-create default registration link
    slug = batch_number.lower().replace(" ", "-")
    if db.query(RegistrationLink).filter(RegistrationLink.slug == slug).first():
        slug = f"{slug}-{secrets.token_hex(2)}"
    link = RegistrationLink(
        branch_id=admin.branch_id,
        batch_id=b.id,
        slug=slug,
        is_active=True,
        max_registrations=payload.max_students,
        created_by=admin.id,
    )
    db.add(link)
    log_admin_activity(db, admin.id, "CREATE_BATCH", "batch", b.id, f"ব্যাচ তৈরি: {b.name}", admin.branch_id)
    db.commit()
    return {"id": b.id, "slug": slug, "message": "ব্যাচ এবং রেজিস্ট্রেশন লিংক তৈরি হয়েছে"}


@router.put("/batches/{batch_id}")
def update_batch(batch_id: int, payload: BatchCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    b = db.query(Batch).filter(Batch.id == batch_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="ব্যাচ পাওয়া যায়নি")
    b.course_id = payload.course_id
    b.name = payload.name
    b.batch_number = payload.batch_number
    b.start_date = _parse_date(payload.start_date)
    b.end_date = _parse_date(payload.end_date)
    b.trainer_id = payload.trainer_id
    b.lab_id = payload.lab_id
    b.morning_start_time = payload.morning_start_time
    b.afternoon_start_time = payload.afternoon_start_time
    b.late_threshold_minutes = payload.late_threshold_minutes
    b.status = payload.status
    log_admin_activity(db, admin.id, "UPDATE_BATCH", "batch", b.id, f"ব্যাচ আপডেট: {b.name}", admin.branch_id)
    db.commit()
    return {"message": "ব্যাচ আপডেট হয়েছে"}


@router.delete("/batches/{batch_id}")
def delete_batch(batch_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    b = db.query(Batch).filter(Batch.id == batch_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="ব্যাচ পাওয়া যায়নি")
    if db.query(Student).filter(Student.batch_id == batch_id).first():
        raise HTTPException(status_code=400, detail="এই ব্যাচে শিক্ষার্থী রয়েছে, আগে শিক্ষার্থীদের স্থানান্তর করুন")
    db.query(RegistrationLink).filter(RegistrationLink.batch_id == batch_id).delete()
    db.delete(b)
    log_admin_activity(db, admin.id, "DELETE_BATCH", "batch", batch_id, f"ব্যাচ মুছে ফেলা হয়েছে: {b.name}", admin.branch_id)
    db.commit()
    return {"message": "ব্যাচ মুছে ফেলা হয়েছে"}


# --- Registration Links ---
@router.post("/registration-links")
def create_registration_link(payload: RegistrationLinkCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    batch = db.query(Batch).filter(Batch.id == payload.batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="ব্যাচ পাওয়া যায়নি")
    slug = (payload.slug or f"{batch.batch_number.lower()}-{secrets.token_hex(2)}").strip().lower().replace(" ", "-")
    if db.query(RegistrationLink).filter(RegistrationLink.slug == slug).first():
        raise HTTPException(status_code=400, detail="এই স্লাগ (Slug) আগেই ব্যবহৃত হয়েছে")
    exp = None
    if payload.expires_at:
        try:
            exp = datetime.fromisoformat(payload.expires_at)
        except ValueError:
            pass
    link = RegistrationLink(
        branch_id=admin.branch_id,
        batch_id=batch.id,
        slug=slug,
        is_active=payload.is_active,
        expires_at=exp,
        max_registrations=payload.max_registrations,
        created_by=admin.id,
    )
    db.add(link)
    db.commit()
    return {"id": link.id, "slug": link.slug, "message": "রেজিস্ট্রেশন লিংক তৈরি হয়েছে"}


@router.patch("/registration-links/{link_id}/toggle")
def toggle_registration_link(link_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    link = db.query(RegistrationLink).filter(RegistrationLink.id == link_id).first()
    if not link:
        raise HTTPException(status_code=404, detail="লিংক পাওয়া যায়নি")
    link.is_active = not link.is_active
    db.commit()
    return {"id": link.id, "is_active": link.is_active}


# --- Trainers & Admins ---
@router.get("/staff")
def list_staff(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    users = db.query(User).filter(User.role.in_(["super_admin", "admin", "trainer"])).order_by(User.id.asc()).all()
    return [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "phone": u.phone,
            "role": u.role,
            "is_active": u.is_active,
            "permissions": json.loads(u.permissions_json) if u.permissions_json else {},
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]


@router.post("/staff")
def create_staff(payload: AdminUserCreate, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    if payload.role not in ("admin", "trainer"):
        raise HTTPException(status_code=400, detail="রোল অবশ্যই admin অথবা trainer হতে হবে")
    validate_password_strength(payload.password)
    email_clean = payload.email.strip().lower()
    if db.query(User).filter(User.email == email_clean).first():
        raise HTTPException(status_code=400, detail="এই ইমেইল আগেই ব্যবহৃত হয়েছে")
    display_name = sanitize_text(payload.full_name or email_clean.split("@")[0]) or email_clean.split("@")[0]
    u = User(
        branch_id=admin.branch_id,
        full_name=display_name,
        email=email_clean,
        phone=payload.phone,
        username=email_clean,
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=True,
        email_verified=True,
        permissions_json=json.dumps(payload.permissions or {}),
    )
    db.add(u)
    db.flush()
    log_admin_activity(db, admin.id, "CREATE_STAFF", "user", u.id, f"অ্যাডমিন তৈরি: {u.full_name} ({u.email})", admin.branch_id)
    db.commit()
    return {"id": u.id, "message": "নতুন অ্যাডমিন অ্যাকাউন্ট তৈরি হয়েছে"}


@router.patch("/staff/{user_id}/toggle")
def toggle_staff(user_id: int, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="অ্যাডমিন পাওয়া যায়নি")
    if u.role == "super_admin" or u.id == admin.id:
        raise HTTPException(status_code=403, detail="মাস্টার অ্যাডমিন (Owner)-কে নিষ্ক্রিয় করা যাবে না")
    u.is_active = not u.is_active
    db.commit()
    return {"id": u.id, "is_active": u.is_active}


@router.delete("/staff/{user_id}")
def delete_staff(user_id: int, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="অ্যাডমিন পাওয়া যায়নি")
    if u.role == "super_admin" or u.id == admin.id:
        raise HTTPException(status_code=403, detail="মাস্টার অ্যাডমিন (Owner)-কে মুছে ফেলা যাবে না")
    db.delete(u)
    log_admin_activity(db, admin.id, "DELETE_STAFF", "user", user_id, f"অ্যাডমিন অপসারণ: {u.email}", admin.branch_id)
    db.commit()
    return {"message": "অ্যাডমিন অপসারণ করা হয়েছে"}
