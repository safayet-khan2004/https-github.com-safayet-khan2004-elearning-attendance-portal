from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..auth import create_notification, get_current_user, hash_password, log_admin_activity, require_admin
from ..database import get_db
from ..models import (
    AttendanceRecord,
    Batch,
    Student,
    StudentBatchAssignment,
    StudentLabAssignment,
    User,
)

router = APIRouter(prefix="/api/students", tags=["Students"])


class StudentCreateAdmin(BaseModel):
    full_name: str
    phone: str
    email: Optional[str] = None
    gender: Optional[str] = None
    date_of_birth: Optional[str] = None
    present_address: Optional[str] = None
    emergency_contact: Optional[str] = None
    course_id: Optional[int] = None
    batch_id: Optional[int] = None
    lab_id: Optional[int] = None
    password: str = "Student@123"
    approval_status: str = "approved"
    account_status: str = "active"
    admin_notes: Optional[str] = None


class StudentUpdateAdmin(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    gender: Optional[str] = None
    date_of_birth: Optional[str] = None
    present_address: Optional[str] = None
    emergency_contact: Optional[str] = None
    course_id: Optional[int] = None
    batch_id: Optional[int] = None
    lab_id: Optional[int] = None
    admin_notes: Optional[str] = None


class StudentSelfUpdate(BaseModel):
    present_address: Optional[str] = None
    emergency_contact: Optional[str] = None
    email: Optional[str] = None
    profile_picture: Optional[str] = None


class TransferRequest(BaseModel):
    batch_id: Optional[int] = None
    lab_id: Optional[int] = None
    note: Optional[str] = None


def _next_code(db: Session) -> str:
    year = datetime.utcnow().year
    count = db.query(Student).count() + 1
    while True:
        code = f"STU-{year}-{count:04d}"
        if not db.query(Student).filter(Student.student_code == code).first():
            return code
        count += 1


def _serialize_student(s: Student) -> dict:
    return {
        "id": s.id,
        "student_code": s.student_code,
        "full_name": s.full_name,
        "phone": s.phone,
        "email": s.email,
        "gender": s.gender,
        "date_of_birth": s.date_of_birth.isoformat() if s.date_of_birth else None,
        "present_address": s.present_address,
        "emergency_contact": s.emergency_contact,
        "profile_picture": s.profile_picture,
        "registration_date": s.registration_date.isoformat() if s.registration_date else None,
        "approval_status": s.approval_status,
        "account_status": s.account_status,
        "course_id": s.course_id,
        "course_name": s.course.name if s.course else None,
        "batch_id": s.batch_id,
        "batch_name": s.batch.name if s.batch else None,
        "lab_id": s.lab_id,
        "lab_name": s.lab.name if s.lab else None,
        "admin_notes": s.admin_notes,
        "created_at": s.created_at.isoformat(),
    }


@router.get("")
def list_students(
    search: Optional[str] = None,
    course_id: Optional[int] = None,
    batch_id: Optional[int] = None,
    lab_id: Optional[int] = None,
    account_status: Optional[str] = None,
    approval_status: Optional[str] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    q = db.query(Student)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Student.full_name.ilike(term),
                Student.student_code.ilike(term),
                Student.phone.ilike(term),
                Student.email.ilike(term),
            )
        )
    if course_id:
        q = q.filter(Student.course_id == course_id)
    if batch_id:
        q = q.filter(Student.batch_id == batch_id)
    if lab_id:
        q = q.filter(Student.lab_id == lab_id)
    if account_status:
        q = q.filter(Student.account_status == account_status)
    if approval_status:
        q = q.filter(Student.approval_status == approval_status)

    students = q.order_by(Student.id.desc()).all()
    return [_serialize_student(s) for s in students]


@router.post("")
def create_student(payload: StudentCreateAdmin, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    if db.query(User).filter(User.phone == payload.phone).first():
        raise HTTPException(status_code=400, detail="এই ফোন নম্বর দিয়ে আগেই শিক্ষার্থী রয়েছে")
    if payload.email and db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=400, detail="এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট রয়েছে")

    code = _next_code(db)
    is_active = payload.approval_status == "approved" and payload.account_status == "active"

    user = User(
        branch_id=admin.branch_id,
        email=payload.email or None,
        phone=payload.phone,
        username=code,
        password_hash=hash_password(payload.password),
        role="student",
        full_name=payload.full_name,
        is_active=is_active,
    )
    db.add(user)
    db.flush()

    dob = None
    if payload.date_of_birth:
        try:
            dob = datetime.strptime(payload.date_of_birth[:10], "%Y-%m-%d").date()
        except ValueError:
            pass

    batch_course_id = payload.course_id
    batch_lab_id = payload.lab_id
    if payload.batch_id:
        b = db.query(Batch).filter(Batch.id == payload.batch_id).first()
        if b:
            batch_course_id = batch_course_id or b.course_id
            batch_lab_id = batch_lab_id or b.lab_id

    st = Student(
        branch_id=admin.branch_id,
        user_id=user.id,
        student_code=code,
        full_name=payload.full_name,
        phone=payload.phone,
        email=payload.email,
        gender=payload.gender,
        date_of_birth=dob,
        present_address=payload.present_address,
        emergency_contact=payload.emergency_contact,
        approval_status=payload.approval_status,
        account_status=payload.account_status,
        course_id=batch_course_id,
        batch_id=payload.batch_id,
        lab_id=batch_lab_id,
        admin_notes=payload.admin_notes,
    )
    db.add(st)
    db.flush()
    log_admin_activity(db, admin.id, "CREATE_STUDENT", "student", st.id, f"নতুন শিক্ষার্থী যোগ: {st.full_name} ({code})", admin.branch_id)
    db.commit()
    return {"id": st.id, "student_code": code, "message": "শিক্ষার্থী সফলভাবে যোগ করা হয়েছে"}


@router.get("/me/profile")
def get_my_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != "student" or not current_user.student:
        raise HTTPException(status_code=403, detail="শুধুমাত্র শিক্ষার্থীর জন্য")
    return _serialize_student(current_user.student)


@router.put("/me/profile")
def update_my_profile(payload: StudentSelfUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != "student" or not current_user.student:
        raise HTTPException(status_code=403, detail="শুধুমাত্র শিক্ষার্থীর জন্য")
    st = current_user.student
    if payload.present_address is not None:
        st.present_address = payload.present_address
    if payload.emergency_contact is not None:
        st.emergency_contact = payload.emergency_contact
    if payload.profile_picture is not None:
        st.profile_picture = payload.profile_picture
    if payload.email is not None and payload.email != st.email:
        if payload.email and db.query(User).filter(User.email == payload.email, User.id != current_user.id).first():
            raise HTTPException(status_code=400, detail="এই ইমেইল অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে")
        st.email = payload.email or None
        current_user.email = payload.email or None
    create_notification(
        db,
        title="প্রোফাইল আপডেট",
        message="আপনার প্রোফাইল তথ্য সফলভাবে আপডেট করা হয়েছে।",
        user_id=current_user.id,
        branch_id=st.branch_id,
    )
    db.commit()
    return _serialize_student(st)


@router.get("/{student_id}")
def get_student(student_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    st = db.query(Student).filter(Student.id == student_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="শিক্ষার্থী পাওয়া যায়নি")
    records = db.query(AttendanceRecord).filter(AttendanceRecord.student_id == st.id).order_by(AttendanceRecord.attendance_date.desc()).all()
    present = sum(1 for r in records if r.status == "P")
    late = sum(1 for r in records if r.status == "L")
    absent = sum(1 for r in records if r.status == "A")
    total = present + late + absent
    pct = round(((present + late) / total * 100), 1) if total > 0 else 0.0

    data = _serialize_student(st)
    data["attendance_summary"] = {
        "total_sessions": total,
        "present": present,
        "late": late,
        "absent": absent,
        "percentage": pct,
    }
    data["recent_attendance"] = [
        {
            "id": r.id,
            "date": r.attendance_date.isoformat(),
            "session_type": r.session_type,
            "status": r.status,
            "arrival_time": r.arrival_time,
        }
        for r in records[:20]
    ]
    return data


@router.put("/{student_id}")
def update_student(student_id: int, payload: StudentUpdateAdmin, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    st = db.query(Student).filter(Student.id == student_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="শিক্ষার্থী পাওয়া যায়নি")
    if payload.full_name is not None:
        st.full_name = payload.full_name
        st.user.full_name = payload.full_name
    if payload.phone is not None:
        st.phone = payload.phone
        st.user.phone = payload.phone
    if payload.email is not None:
        st.email = payload.email or None
        st.user.email = payload.email or None
    if payload.gender is not None:
        st.gender = payload.gender
    if payload.date_of_birth is not None:
        try:
            st.date_of_birth = datetime.strptime(payload.date_of_birth[:10], "%Y-%m-%d").date()
        except ValueError:
            pass
    if payload.present_address is not None:
        st.present_address = payload.present_address
    if payload.emergency_contact is not None:
        st.emergency_contact = payload.emergency_contact
    if payload.course_id is not None:
        st.course_id = payload.course_id
    if payload.batch_id is not None:
        st.batch_id = payload.batch_id
    if payload.lab_id is not None:
        st.lab_id = payload.lab_id
    if payload.admin_notes is not None:
        st.admin_notes = payload.admin_notes

    log_admin_activity(db, admin.id, "UPDATE_STUDENT", "student", st.id, f"শিক্ষার্থী তথ্য আপডেট: {st.student_code}", admin.branch_id)
    db.commit()
    return {"message": "শিক্ষার্থীর তথ্য আপডেট হয়েছে"}


@router.post("/{student_id}/approve")
def approve_student(student_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    st = db.query(Student).filter(Student.id == student_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="শিক্ষার্থী পাওয়া যায়নি")
    st.approval_status = "approved"
    st.account_status = "active"
    st.user.is_active = True
    create_notification(
        db,
        title="নিবন্ধন অনুমোদিত",
        message=f"অভিনন্দন {st.full_name}! আপনার নিবন্ধন ({st.student_code}) অনুমোদিত হয়েছে। এখন আপনি লগইন করতে পারবেন।",
        user_id=st.user_id,
        branch_id=st.branch_id,
    )
    log_admin_activity(db, admin.id, "APPROVE_STUDENT", "student", st.id, f"নিবন্ধন অনুমোদন: {st.student_code}", admin.branch_id)
    db.commit()
    return {"message": "শিক্ষার্থীর নিবন্ধন অনুমোদিত হয়েছে"}


@router.post("/{student_id}/reject")
def reject_student(student_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    st = db.query(Student).filter(Student.id == student_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="শিক্ষার্থী পাওয়া যায়নি")
    st.approval_status = "rejected"
    st.account_status = "inactive"
    st.user.is_active = False
    log_admin_activity(db, admin.id, "REJECT_STUDENT", "student", st.id, f"নিবন্ধন বাতিল: {st.student_code}", admin.branch_id)
    db.commit()
    return {"message": "শিক্ষার্থীর নিবন্ধন বাতিল করা হয়েছে"}


@router.patch("/{student_id}/toggle-status")
def toggle_student_status(student_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    st = db.query(Student).filter(Student.id == student_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="শিক্ষার্থী পাওয়া যায়নি")
    new_active = st.account_status != "active"
    st.account_status = "active" if new_active else "inactive"
    st.user.is_active = new_active
    log_admin_activity(db, admin.id, "TOGGLE_STUDENT_STATUS", "student", st.id, f"স্ট্যাটাস পরিবর্তন ({st.account_status}): {st.student_code}", admin.branch_id)
    db.commit()
    return {"account_status": st.account_status}


@router.post("/{student_id}/transfer")
def transfer_student(student_id: int, payload: TransferRequest, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    st = db.query(Student).filter(Student.id == student_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="শিক্ষার্থী পাওয়া যায়নি")
    if payload.batch_id and payload.batch_id != st.batch_id:
        batch = db.query(Batch).filter(Batch.id == payload.batch_id).first()
        if not batch:
            raise HTTPException(status_code=404, detail="নতুন ব্যাচ পাওয়া যায়নি")
        st.batch_id = batch.id
        st.course_id = batch.course_id
        db.add(StudentBatchAssignment(branch_id=st.branch_id, student_id=st.id, batch_id=batch.id, assigned_by=admin.id, note=payload.note))
    if payload.lab_id and payload.lab_id != st.lab_id:
        st.lab_id = payload.lab_id
        db.add(StudentLabAssignment(branch_id=st.branch_id, student_id=st.id, lab_id=payload.lab_id, assigned_by=admin.id, note=payload.note))

    log_admin_activity(db, admin.id, "TRANSFER_STUDENT", "student", st.id, f"স্থানান্তর: {st.student_code}", admin.branch_id)
    db.commit()
    return {"message": "শিক্ষার্থী সফলভাবে স্থানান্তরিত হয়েছে (পূর্বের উপস্থিতি সংরক্ষিত রয়েছে)"}


@router.delete("/{student_id}")
def delete_student(student_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    st = db.query(Student).filter(Student.id == student_id).first()
    if not st:
        raise HTTPException(status_code=404, detail="শিক্ষার্থী পাওয়া যায়নি")
    user = st.user
    db.query(AttendanceRecord).filter(AttendanceRecord.student_id == st.id).delete()
    db.delete(st)
    if user:
        db.delete(user)
    log_admin_activity(db, admin.id, "DELETE_STUDENT", "student", student_id, f"শিক্ষার্থী মুছে ফেলা হয়েছে: {st.student_code}", admin.branch_id)
    db.commit()
    return {"message": "শিক্ষার্থী মুছে ফেলা হয়েছে"}
