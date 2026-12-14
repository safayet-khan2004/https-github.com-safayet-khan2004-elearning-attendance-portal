from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..auth import create_notification, get_current_user, log_admin_activity, require_admin, require_super_admin
from ..config import BASE_DIR
from ..database import get_db
from ..models import (
    AdminActivityLog,
    AttendanceRecord,
    AttendanceSession,
    Branch,
    ClassSchedule,
    LeaveApplication,
    Notification,
    SystemSetting,
    User,
)

router = APIRouter(prefix="/api/ops", tags=["Operations"])


class LeaveCreate(BaseModel):
    leave_date: str
    session_type: str  # morning, afternoon, both
    reason: str
    document_path: Optional[str] = None


class LeaveReview(BaseModel):
    status: str  # approved, rejected
    review_note: Optional[str] = None


class ScheduleCreate(BaseModel):
    class_date: str
    session_type: str  # morning, afternoon
    start_time: str
    end_time: str
    course_id: int
    batch_id: int
    trainer_id: Optional[int] = None
    lab_id: Optional[int] = None
    status: str = "scheduled"
    is_holiday: bool = False
    notes: Optional[str] = None


class BranchCreate(BaseModel):
    name: str
    code: str
    address: Optional[str] = None
    phone: Optional[str] = None


class SettingUpdate(BaseModel):
    key: str
    value: str


# --- Leave Management ---
@router.post("/leaves")
def apply_leave(payload: LeaveCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != "student" or not current_user.student:
        raise HTTPException(status_code=403, detail="শুধুমাত্র শিক্ষার্থীরা ছুটির আবেদন করতে পারবেন")
    try:
        l_date = datetime.strptime(payload.leave_date[:10], "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="সঠিক তারিখ দিন")
    if payload.session_type not in ("morning", "afternoon", "both"):
        raise HTTPException(status_code=400, detail="সঠিক সেশন নির্বাচন করুন")

    leave = LeaveApplication(
        branch_id=current_user.branch_id,
        student_id=current_user.student.id,
        leave_date=l_date,
        session_type=payload.session_type,
        reason=payload.reason,
        document_path=payload.document_path,
        status="pending",
    )
    db.add(leave)
    create_notification(
        db,
        title="নতুন ছুটির আবেদন",
        message=f"{current_user.full_name} ({current_user.student.student_code}) {l_date.isoformat()} তারিখের জন্য ছুটির আবেদন করেছেন।",
        target_role="admin",
        branch_id=current_user.branch_id,
    )
    db.commit()
    return {"id": leave.id, "message": "ছুটির আবেদন সফলভাবে জমা দেওয়া হয়েছে"}


@router.get("/leaves")
def list_leaves(
    status: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(LeaveApplication)
    if current_user.role == "student" and current_user.student:
        q = q.filter(LeaveApplication.student_id == current_user.student.id)
    if status:
        q = q.filter(LeaveApplication.status == status)
    leaves = q.order_by(LeaveApplication.created_at.desc()).all()
    return [
        {
            "id": l.id,
            "student_id": l.student_id,
            "student_code": l.student.student_code if l.student else "",
            "student_name": l.student.full_name if l.student else "",
            "leave_date": l.leave_date.isoformat(),
            "session_type": l.session_type,
            "reason": l.reason,
            "status": l.status,
            "review_note": l.review_note,
            "created_at": l.created_at.isoformat(),
        }
        for l in leaves
    ]


@router.post("/leaves/{leave_id}/review")
def review_leave(leave_id: int, payload: LeaveReview, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    leave = db.query(LeaveApplication).filter(LeaveApplication.id == leave_id).first()
    if not leave:
        raise HTTPException(status_code=404, detail="ছুটির আবেদন পাওয়া যায়নি")
    if payload.status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="অবৈধ স্ট্যাটাস")

    leave.status = payload.status
    leave.reviewed_by = admin.id
    leave.reviewed_at = datetime.utcnow()
    leave.review_note = payload.review_note

    if payload.status == "approved" and leave.student and leave.student.batch_id:
        st = leave.student
        sessions_to_mark = ["morning", "afternoon"] if leave.session_type == "both" else [leave.session_type]
        for stype in sessions_to_mark:
            sess = (
                db.query(AttendanceSession)
                .filter(
                    AttendanceSession.batch_id == st.batch_id,
                    AttendanceSession.attendance_date == leave.leave_date,
                    AttendanceSession.session_type == stype,
                )
                .first()
            )
            if not sess:
                sess = AttendanceSession(
                    branch_id=st.branch_id,
                    attendance_date=leave.leave_date,
                    course_id=st.course_id or 1,
                    batch_id=st.batch_id,
                    lab_id=st.lab_id,
                    session_type=stype,
                    is_finalized=True,
                    submitted_by=admin.id,
                )
                db.add(sess)
                db.flush()
            existing = (
                db.query(AttendanceRecord)
                .filter(
                    AttendanceRecord.student_id == st.id,
                    AttendanceRecord.attendance_date == leave.leave_date,
                    AttendanceRecord.session_type == stype,
                )
                .first()
            )
            if not existing:
                db.add(
                    AttendanceRecord(
                        branch_id=st.branch_id,
                        session_id=sess.id,
                        student_id=st.id,
                        course_id=st.course_id or 1,
                        batch_id=st.batch_id,
                        lab_id=st.lab_id,
                        attendance_date=leave.leave_date,
                        session_type=stype,
                        status="LEAVE",
                        recorded_by=admin.id,
                    )
                )

    create_notification(
        db,
        title="ছুটির আবেদনের সিদ্ধান্ত",
        message=f"আপনার {leave.leave_date.isoformat()} তারিখের ছুটির আবেদন {'অনুমোদিত' if payload.status == 'approved' else 'বাতিল'} হয়েছে।",
        user_id=leave.student.user_id if leave.student else None,
        branch_id=leave.branch_id,
    )
    log_admin_activity(db, admin.id, "REVIEW_LEAVE", "leave", leave.id, f"ছুটি {payload.status}", admin.branch_id)
    db.commit()
    return {"message": "ছুটির আবেদন পর্যালোচনা সম্পন্ন হয়েছে"}


# --- Class Schedule ---
@router.get("/schedules")
def list_schedules(batch_id: Optional[int] = None, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(ClassSchedule)
    if current_user.role == "student" and current_user.student and current_user.student.batch_id:
        q = q.filter(ClassSchedule.batch_id == current_user.student.batch_id)
    elif batch_id:
        q = q.filter(ClassSchedule.batch_id == batch_id)
    rows = q.order_by(ClassSchedule.class_date.asc(), ClassSchedule.start_time.asc()).all()
    return [
        {
            "id": s.id,
            "class_date": s.class_date.isoformat(),
            "session_type": s.session_type,
            "start_time": s.start_time,
            "end_time": s.end_time,
            "course_id": s.course_id,
            "batch_id": s.batch_id,
            "trainer_id": s.trainer_id,
            "lab_id": s.lab_id,
            "status": s.status,
            "is_holiday": s.is_holiday,
            "notes": s.notes,
        }
        for s in rows
    ]


@router.post("/schedules")
def create_schedule(payload: ScheduleCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    c_date = datetime.strptime(payload.class_date[:10], "%Y-%m-%d").date()
    sched = ClassSchedule(
        branch_id=admin.branch_id,
        class_date=c_date,
        session_type=payload.session_type,
        start_time=payload.start_time,
        end_time=payload.end_time,
        course_id=payload.course_id,
        batch_id=payload.batch_id,
        trainer_id=payload.trainer_id,
        lab_id=payload.lab_id,
        status=payload.status,
        is_holiday=payload.is_holiday,
        notes=payload.notes,
    )
    db.add(sched)
    log_admin_activity(db, admin.id, "CREATE_SCHEDULE", "schedule", None, f"ক্লাস সময়সূচি: {c_date.isoformat()} ({payload.session_type})", admin.branch_id)
    db.commit()
    return {"id": sched.id, "message": "ক্লাস সময়সূচি তৈরি হয়েছে"}


@router.patch("/schedules/{sched_id}/status")
def update_schedule_status(sched_id: int, status: str, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    s = db.query(ClassSchedule).filter(ClassSchedule.id == sched_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="সময়সূচি পাওয়া যায়নি")
    s.status = status
    db.commit()
    return {"message": "সময়সূচি আপডেট হয়েছে"}


# --- Notifications ---
@router.get("/notifications")
def list_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Notification)
    if current_user.role == "student":
        q = q.filter(Notification.user_id == current_user.id)
    else:
        q = q.filter(or_(Notification.user_id == current_user.id, Notification.target_role == "admin"))
    rows = q.order_by(Notification.created_at.desc()).limit(40).all()
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "channel": n.channel,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.query(Notification).filter(Notification.id == notif_id).first()
    if n:
        n.is_read = True
        db.commit()
    return {"ok": True}


# --- Activity Logs, Settings, Branches, Backup ---
@router.get("/activity-logs")
def list_activity_logs(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    logs = db.query(AdminActivityLog).order_by(AdminActivityLog.created_at.desc()).limit(150).all()
    return [
        {
            "id": l.id,
            "admin_name": l.admin.full_name if l.admin else "Admin",
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]


@router.get("/settings")
def get_settings(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rows = db.query(SystemSetting).all()
    return {r.key: r.value for r in rows}


@router.put("/settings")
def update_setting(payload: SettingUpdate, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    row = db.query(SystemSetting).filter(SystemSetting.key == payload.key).first()
    if row:
        row.value = payload.value
    else:
        db.add(SystemSetting(branch_id=admin.branch_id, key=payload.key, value=payload.value))
    log_admin_activity(db, admin.id, "UPDATE_SETTING", "setting", None, f"{payload.key} = {payload.value}", admin.branch_id)
    db.commit()
    return {"message": "সেটিংস সংরক্ষিত হয়েছে"}


@router.get("/branches")
def list_branches(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return [
        {
            "id": b.id,
            "name": b.name,
            "code": b.code,
            "address": b.address,
            "phone": b.phone,
            "is_active": b.is_active,
        }
        for b in db.query(Branch).all()
    ]


@router.post("/branches")
def create_branch(payload: BranchCreate, db: Session = Depends(get_db), admin: User = Depends(require_super_admin)):
    b = Branch(name=payload.name, code=payload.code, address=payload.address, phone=payload.phone)
    db.add(b)
    db.commit()
    return {"id": b.id, "message": "নতুন শাখা তৈরি হয়েছে"}


@router.get("/backup")
def download_backup(_: User = Depends(require_super_admin)):
    db_file = BASE_DIR / "school.db"
    if not db_file.exists():
        raise HTTPException(status_code=404, detail="ডাটাবেস ফাইল পাওয়া যায়নি")
    return FileResponse(str(db_file), filename=f"school_backup_{datetime.utcnow().strftime('%Y%m%d_%H%M')}.db")
