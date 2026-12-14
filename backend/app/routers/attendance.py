from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..auth import create_notification, get_current_user, log_admin_activity, require_admin
from ..database import get_db
from ..models import (
    AttendanceAuditLog,
    AttendanceRecord,
    AttendanceSession,
    Batch,
    Student,
    User,
)

router = APIRouter(prefix="/api/attendance", tags=["Attendance"])


class AttendanceItemInput(BaseModel):
    student_id: int
    status: str  # P, A, L, LEAVE
    arrival_time: Optional[str] = None  # HH:MM


class AttendanceSubmitRequest(BaseModel):
    attendance_date: str  # YYYY-MM-DD
    course_id: int
    batch_id: int
    lab_id: Optional[int] = None
    session_type: str  # morning, afternoon
    lock_session: bool = False
    records: List[AttendanceItemInput]


class AttendanceUpdateRequest(BaseModel):
    status: str  # P, A, L, LEAVE
    arrival_time: Optional[str] = None
    reason: str


def _calc_late_minutes(start_time: Optional[str], arrival_time: Optional[str]) -> Optional[int]:
    if not start_time or not arrival_time:
        return None
    try:
        sh, sm = map(int, start_time.split(":"))
        ah, am = map(int, arrival_time.split(":"))
        diff = (ah * 60 + am) - (sh * 60 + sm)
        return max(0, diff)
    except Exception:
        return None


@router.get("/sheet")
def get_attendance_sheet(
    attendance_date: str,
    batch_id: int,
    session_type: str,
    lab_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    if session_type not in ("morning", "afternoon"):
        raise HTTPException(status_code=400, detail="সেশন অবশ্যই morning অথবা afternoon হতে হবে")
    try:
        att_date = datetime.strptime(attendance_date[:10], "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="সঠিক তারিখ দিন (YYYY-MM-DD)")

    batch = db.query(Batch).filter(Batch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="ব্যাচ পাওয়া যায়নি")

    st_q = db.query(Student).filter(
        Student.batch_id == batch_id,
        Student.approval_status == "approved",
        Student.account_status == "active",
    )
    if lab_id:
        st_q = st_q.filter(Student.lab_id == lab_id)
    students = st_q.order_by(Student.student_code.asc()).all()

    session = (
        db.query(AttendanceSession)
        .filter(
            AttendanceSession.batch_id == batch_id,
            AttendanceSession.attendance_date == att_date,
            AttendanceSession.session_type == session_type,
        )
        .first()
    )

    existing_records = {}
    if session:
        recs = db.query(AttendanceRecord).filter(AttendanceRecord.session_id == session.id).all()
        existing_records = {r.student_id: r for r in recs}

    return {
        "session_id": session.id if session else None,
        "is_locked": session.is_locked if session else False,
        "attendance_date": att_date.isoformat(),
        "session_type": session_type,
        "batch_id": batch.id,
        "batch_name": batch.name,
        "course_id": batch.course_id,
        "course_name": batch.course.name if batch.course else None,
        "lab_id": lab_id or batch.lab_id,
        "start_time": batch.morning_start_time if session_type == "morning" else batch.afternoon_start_time,
        "students": [
            {
                "student_id": s.id,
                "student_code": s.student_code,
                "full_name": s.full_name,
                "phone": s.phone,
                "lab_name": s.lab.name if s.lab else None,
                "record_id": existing_records[s.id].id if s.id in existing_records else None,
                "status": existing_records[s.id].status if s.id in existing_records else "P",
                "arrival_time": existing_records[s.id].arrival_time if s.id in existing_records else None,
                "late_minutes": existing_records[s.id].late_minutes if s.id in existing_records else None,
            }
            for s in students
        ],
    }


@router.post("/submit")
def submit_attendance(payload: AttendanceSubmitRequest, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    if payload.session_type not in ("morning", "afternoon"):
        raise HTTPException(status_code=400, detail="অবৈধ সেশন")
    try:
        att_date = datetime.strptime(payload.attendance_date[:10], "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="অবৈধ তারিখ")

    batch = db.query(Batch).filter(Batch.id == payload.batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="ব্যাচ পাওয়া যায়নি")

    session = (
        db.query(AttendanceSession)
        .filter(
            AttendanceSession.batch_id == payload.batch_id,
            AttendanceSession.attendance_date == att_date,
            AttendanceSession.session_type == payload.session_type,
        )
        .first()
    )

    if session and session.is_locked:
        raise HTTPException(status_code=400, detail="এই সেশনের উপস্থিতি লক করা আছে। পরিবর্তন করতে আগে Reopen করুন।")

    if not session:
        session = AttendanceSession(
            branch_id=admin.branch_id,
            attendance_date=att_date,
            course_id=payload.course_id,
            batch_id=payload.batch_id,
            lab_id=payload.lab_id or batch.lab_id,
            session_type=payload.session_type,
            is_locked=payload.lock_session,
            is_finalized=True,
            submitted_by=admin.id,
        )
        db.add(session)
        db.flush()
    else:
        session.is_locked = payload.lock_session
        session.submitted_by = admin.id
        session.submitted_at = datetime.utcnow()

    start_time = batch.morning_start_time if payload.session_type == "morning" else batch.afternoon_start_time
    saved_count = 0

    for item in payload.records:
        if item.status not in ("P", "A", "L", "LEAVE"):
            raise HTTPException(status_code=400, detail=f"অবৈধ স্ট্যাটাস: {item.status}")
        if item.status == "L" and not item.arrival_time:
            raise HTTPException(status_code=400, detail="Late (L) স্ট্যাটাসের জন্য Arrival Time দেওয়া আবশ্যক")

        st = db.query(Student).filter(Student.id == item.student_id).first()
        if not st:
            continue

        late_mins = _calc_late_minutes(start_time, item.arrival_time) if item.status == "L" else None

        existing = (
            db.query(AttendanceRecord)
            .filter(
                AttendanceRecord.student_id == item.student_id,
                AttendanceRecord.attendance_date == att_date,
                AttendanceRecord.session_type == payload.session_type,
            )
            .first()
        )
        if existing:
            if existing.status != item.status or existing.arrival_time != item.arrival_time:
                db.add(
                    AttendanceAuditLog(
                        branch_id=admin.branch_id,
                        attendance_record_id=existing.id,
                        student_id=st.id,
                        student_code=st.student_code,
                        student_name=st.full_name,
                        attendance_date=att_date,
                        session_type=payload.session_type,
                        previous_status=existing.status,
                        updated_status=item.status,
                        previous_arrival_time=existing.arrival_time,
                        updated_arrival_time=item.arrival_time if item.status == "L" else None,
                        modified_by=admin.id,
                        modification_reason="সেশন আপডেট",
                    )
                )
            existing.status = item.status
            existing.arrival_time = item.arrival_time if item.status == "L" else None
            existing.late_minutes = late_mins
            existing.recorded_by = admin.id
        else:
            rec = AttendanceRecord(
                branch_id=admin.branch_id,
                session_id=session.id,
                student_id=st.id,
                course_id=payload.course_id,
                batch_id=payload.batch_id,
                lab_id=payload.lab_id or st.lab_id,
                attendance_date=att_date,
                session_type=payload.session_type,
                status=item.status,
                arrival_time=item.arrival_time if item.status == "L" else None,
                late_minutes=late_mins,
                recorded_by=admin.id,
            )
            db.add(rec)
            create_notification(
                db,
                title="উপস্থিতি সংরক্ষিত",
                message=f"{att_date.isoformat()} ({'সকাল' if payload.session_type == 'morning' else 'বিকাল'}) সেশনে আপনার উপস্থিতি: {item.status}",
                user_id=st.user_id,
                branch_id=st.branch_id,
            )
        saved_count += 1

    log_admin_activity(
        db,
        admin.id,
        "SUBMIT_ATTENDANCE",
        "attendance_session",
        session.id,
        f"উপস্থিতি সংরক্ষণ: {att_date.isoformat()} ({payload.session_type}), ব্যাচ #{payload.batch_id}, মোট {saved_count} জন",
        admin.branch_id,
    )
    db.commit()
    return {"message": f"উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে ({saved_count} জন)", "session_id": session.id}


@router.post("/sessions/{session_id}/reopen")
def reopen_session(session_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    sess = db.query(AttendanceSession).filter(AttendanceSession.id == session_id).first()
    if not sess:
        raise HTTPException(status_code=404, detail="সেশন পাওয়া যায়নি")
    sess.is_locked = False
    log_admin_activity(db, admin.id, "REOPEN_ATTENDANCE", "attendance_session", sess.id, "সেশন পুনরায় খোলা হয়েছে", admin.branch_id)
    db.commit()
    return {"message": "সেশন পুনরায় খোলা হয়েছে"}


@router.put("/records/{record_id}")
def update_attendance_record(
    record_id: int,
    payload: AttendanceUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    rec = db.query(AttendanceRecord).filter(AttendanceRecord.id == record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="উপস্থিতি রেকর্ড পাওয়া যায়নি")
    if payload.status == "L" and not payload.arrival_time:
        raise HTTPException(status_code=400, detail="Late (L) এর জন্য Arrival Time আবশ্যক")

    st = rec.student
    batch = db.query(Batch).filter(Batch.id == rec.batch_id).first()
    start_time = None
    if batch:
        start_time = batch.morning_start_time if rec.session_type == "morning" else batch.afternoon_start_time

    db.add(
        AttendanceAuditLog(
            branch_id=admin.branch_id,
            attendance_record_id=rec.id,
            student_id=st.id,
            student_code=st.student_code,
            student_name=st.full_name,
            attendance_date=rec.attendance_date,
            session_type=rec.session_type,
            previous_status=rec.status,
            updated_status=payload.status,
            previous_arrival_time=rec.arrival_time,
            updated_arrival_time=payload.arrival_time if payload.status == "L" else None,
            modified_by=admin.id,
            modification_reason=payload.reason,
        )
    )

    rec.status = payload.status
    rec.arrival_time = payload.arrival_time if payload.status == "L" else None
    rec.late_minutes = _calc_late_minutes(start_time, payload.arrival_time) if payload.status == "L" else None
    rec.recorded_by = admin.id

    create_notification(
        db,
        title="উপস্থিতি সংশোধন",
        message=f"{rec.attendance_date.isoformat()} ({rec.session_type}) এর উপস্থিতি পরিবর্তন করে {payload.status} করা হয়েছে।",
        user_id=st.user_id,
        branch_id=st.branch_id,
    )
    db.commit()
    return {"message": "উপস্থিতি আপডেট ও অডিট লগ সংরক্ষিত হয়েছে"}


@router.delete("/records/{record_id}")
def delete_attendance_record(
    record_id: int,
    reason: str = "অ্যাডমিন কর্তৃক মুছে ফেলা হয়েছে",
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    rec = db.query(AttendanceRecord).filter(AttendanceRecord.id == record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="রেকর্ড পাওয়া যায়নি")
    st = rec.student
    db.add(
        AttendanceAuditLog(
            branch_id=admin.branch_id,
            attendance_record_id=rec.id,
            student_id=st.id,
            student_code=st.student_code,
            student_name=st.full_name,
            attendance_date=rec.attendance_date,
            session_type=rec.session_type,
            previous_status=rec.status,
            updated_status="DELETED",
            previous_arrival_time=rec.arrival_time,
            updated_arrival_time=None,
            modified_by=admin.id,
            modification_reason=reason,
        )
    )
    db.delete(rec)
    db.commit()
    return {"message": "রেকর্ড মুছে ফেলা হয়েছে এবং অডিট লগ সংরক্ষিত হয়েছে"}


@router.get("/history")
def list_attendance_history(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    batch_id: Optional[int] = None,
    lab_id: Optional[int] = None,
    session_type: Optional[str] = None,
    status: Optional[str] = None,
    student_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    q = db.query(AttendanceRecord)
    if date_from:
        q = q.filter(AttendanceRecord.attendance_date >= datetime.strptime(date_from[:10], "%Y-%m-%d").date())
    if date_to:
        q = q.filter(AttendanceRecord.attendance_date <= datetime.strptime(date_to[:10], "%Y-%m-%d").date())
    if batch_id:
        q = q.filter(AttendanceRecord.batch_id == batch_id)
    if lab_id:
        q = q.filter(AttendanceRecord.lab_id == lab_id)
    if session_type:
        q = q.filter(AttendanceRecord.session_type == session_type)
    if status:
        q = q.filter(AttendanceRecord.status == status)
    if student_id:
        q = q.filter(AttendanceRecord.student_id == student_id)

    recs = q.order_by(AttendanceRecord.attendance_date.desc(), AttendanceRecord.id.desc()).limit(300).all()
    return [
        {
            "id": r.id,
            "student_id": r.student_id,
            "student_code": r.student.student_code if r.student else "",
            "student_name": r.student.full_name if r.student else "",
            "batch_id": r.batch_id,
            "attendance_date": r.attendance_date.isoformat(),
            "session_type": r.session_type,
            "status": r.status,
            "arrival_time": r.arrival_time,
            "late_minutes": r.late_minutes,
            "updated_at": r.updated_at.isoformat(),
        }
        for r in recs
    ]


@router.get("/audit-logs")
def get_audit_logs(student_id: Optional[int] = None, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    q = db.query(AttendanceAuditLog)
    if student_id:
        q = q.filter(AttendanceAuditLog.student_id == student_id)
    logs = q.order_by(AttendanceAuditLog.modified_at.desc()).limit(200).all()
    return [
        {
            "id": l.id,
            "student_id": l.student_id,
            "student_code": l.student_code,
            "student_name": l.student_name,
            "attendance_date": l.attendance_date.isoformat(),
            "session_type": l.session_type,
            "previous_status": l.previous_status,
            "updated_status": l.updated_status,
            "previous_arrival_time": l.previous_arrival_time,
            "updated_arrival_time": l.updated_arrival_time,
            "modified_by_name": l.modifier.full_name if l.modifier else "Admin",
            "modification_reason": l.modification_reason,
            "modified_at": l.modified_at.isoformat(),
        }
        for l in logs
    ]


@router.get("/student/me")
def get_my_attendance(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != "student" or not current_user.student:
        raise HTTPException(status_code=403, detail="শুধুমাত্র শিক্ষার্থীর জন্য")
    st = current_user.student
    recs = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.student_id == st.id)
        .order_by(AttendanceRecord.attendance_date.desc())
        .all()
    )

    present = sum(1 for r in recs if r.status == "P")
    late = sum(1 for r in recs if r.status == "L")
    absent = sum(1 for r in recs if r.status == "A")
    leave_cnt = sum(1 for r in recs if r.status == "LEAVE")
    total_counted = present + late + absent
    pct = round(((present + late) / total_counted * 100), 1) if total_counted > 0 else 0.0

    morning_recs = [r for r in recs if r.session_type == "morning"]
    afternoon_recs = [r for r in recs if r.session_type == "afternoon"]

    def _sess_stats(items):
        p = sum(1 for r in items if r.status == "P")
        l = sum(1 for r in items if r.status == "L")
        a = sum(1 for r in items if r.status == "A")
        t = p + l + a
        return {
            "total": t,
            "present": p,
            "late": l,
            "absent": a,
            "percentage": round(((p + l) / t * 100), 1) if t > 0 else 0.0,
        }

    calendar_map = {}
    for r in recs:
        d = r.attendance_date.isoformat()
        if d not in calendar_map:
            calendar_map[d] = {"date": d, "morning": None, "afternoon": None}
        calendar_map[d][r.session_type] = {
            "status": r.status,
            "arrival_time": r.arrival_time,
            "late_minutes": r.late_minutes,
        }

    return {
        "summary": {
            "total_classes": total_counted,
            "present": present,
            "absent": absent,
            "late": late,
            "leave": leave_cnt,
            "percentage": pct,
            "morning": _sess_stats(morning_recs),
            "afternoon": _sess_stats(afternoon_recs),
        },
        "calendar": calendar_map,
        "history": [
            {
                "id": r.id,
                "date": r.attendance_date.isoformat(),
                "session_type": r.session_type,
                "status": r.status,
                "arrival_time": r.arrival_time,
                "late_minutes": r.late_minutes,
            }
            for r in recs
        ],
    }
