from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..auth import require_admin
from ..database import get_db
from ..models import (
    AttendanceRecord,
    Batch,
    Course,
    Lab,
    Student,
    SystemSetting,
    User,
)

router = APIRouter(prefix="/api/reports", tags=["Reports & Analytics"])


def _get_min_attendance_threshold(db: Session) -> float:
    setting = db.query(SystemSetting).filter(SystemSetting.key == "min_attendance_percentage").first()
    try:
        return float(setting.value) if setting else 80.0
    except Exception:
        return 80.0


@router.get("/dashboard")
def get_admin_dashboard(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    total_students = db.query(Student).count()
    active_students = db.query(Student).filter(Student.account_status == "active").count()
    inactive_students = db.query(Student).filter(Student.account_status == "inactive").count()
    pending_registrations = db.query(Student).filter(Student.approval_status == "pending").count()
    total_courses = db.query(Course).count()
    total_batches = db.query(Batch).count()
    total_labs = db.query(Lab).count()
    total_trainers = db.query(User).filter(User.role.in_(["trainer", "admin"])).count()

    today = date.today()
    today_recs = db.query(AttendanceRecord).filter(AttendanceRecord.attendance_date == today).all()

    def _count_session(sess: str):
        items = [r for r in today_recs if r.session_type == sess]
        return {
            "present": sum(1 for r in items if r.status == "P"),
            "absent": sum(1 for r in items if r.status == "A"),
            "late": sum(1 for r in items if r.status == "L"),
        }

    all_recs = db.query(AttendanceRecord).all()
    p_all = sum(1 for r in all_recs if r.status == "P")
    l_all = sum(1 for r in all_recs if r.status == "L")
    a_all = sum(1 for r in all_recs if r.status == "A")
    t_all = p_all + l_all + a_all
    overall_pct = round(((p_all + l_all) / t_all * 100), 1) if t_all > 0 else 0.0

    min_threshold = _get_min_attendance_threshold(db)

    # Per-student stats
    by_student = defaultdict(list)
    for r in all_recs:
        by_student[r.student_id].append(r)

    low_attendance = []
    frequently_absent = []
    frequently_late = []

    students = db.query(Student).filter(Student.approval_status == "approved").all()
    for st in students:
        recs = by_student.get(st.id, [])
        p = sum(1 for r in recs if r.status == "P")
        l = sum(1 for r in recs if r.status == "L")
        a = sum(1 for r in recs if r.status == "A")
        t = p + l + a
        if t == 0:
            continue
        pct = round(((p + l) / t * 100), 1)
        item = {
            "student_id": st.id,
            "student_code": st.student_code,
            "full_name": st.full_name,
            "batch_name": st.batch.name if st.batch else "",
            "percentage": pct,
            "absent": a,
            "late": l,
            "total": t,
        }
        if pct < min_threshold:
            low_attendance.append(item)
        if a >= 2:
            frequently_absent.append(item)
        if l >= 2:
            frequently_late.append(item)

    low_attendance.sort(key=lambda x: x["percentage"])
    frequently_absent.sort(key=lambda x: x["absent"], reverse=True)
    frequently_late.sort(key=lambda x: x["late"], reverse=True)

    # Batch-wise summary
    batches = db.query(Batch).all()
    batch_summary = []
    for b in batches:
        brecs = [r for r in all_recs if r.batch_id == b.id]
        bp = sum(1 for r in brecs if r.status == "P")
        bl = sum(1 for r in brecs if r.status == "L")
        ba = sum(1 for r in brecs if r.status == "A")
        bt = bp + bl + ba
        batch_summary.append({
            "batch_id": b.id,
            "batch_name": b.name,
            "present": bp,
            "late": bl,
            "absent": ba,
            "percentage": round(((bp + bl) / bt * 100), 1) if bt > 0 else 0.0,
        })

    # Lab-wise summary
    labs = db.query(Lab).all()
    lab_summary = []
    for l in labs:
        lrecs = [r for r in all_recs if r.lab_id == l.id]
        lp = sum(1 for r in lrecs if r.status == "P")
        ll = sum(1 for r in lrecs if r.status == "L")
        la = sum(1 for r in lrecs if r.status == "A")
        lt = lp + ll + la
        lab_summary.append({
            "lab_id": l.id,
            "lab_name": l.name,
            "present": lp,
            "late": ll,
            "absent": la,
            "percentage": round(((lp + ll) / lt * 100), 1) if lt > 0 else 0.0,
        })

    recent_regs = db.query(Student).order_by(Student.created_at.desc()).limit(5).all()
    recent_atts = db.query(AttendanceRecord).order_by(AttendanceRecord.created_at.desc()).limit(8).all()

    return {
        "cards": {
            "total_students": total_students,
            "active_students": active_students,
            "inactive_students": inactive_students,
            "pending_registrations": pending_registrations,
            "total_courses": total_courses,
            "total_batches": total_batches,
            "total_labs": total_labs,
            "total_trainers": total_trainers,
        },
        "today_attendance": {
            "date": today.isoformat(),
            "morning": _count_session("morning"),
            "afternoon": _count_session("afternoon"),
        },
        "overall_percentage": overall_pct,
        "min_attendance_threshold": min_threshold,
        "low_attendance_students": low_attendance[:10],
        "frequently_absent_students": frequently_absent[:10],
        "frequently_late_students": frequently_late[:10],
        "batch_summary": batch_summary,
        "lab_summary": lab_summary,
        "recent_registrations": [
            {
                "id": s.id,
                "student_code": s.student_code,
                "full_name": s.full_name,
                "batch_name": s.batch.name if s.batch else "",
                "approval_status": s.approval_status,
                "created_at": s.created_at.isoformat(),
            }
            for s in recent_regs
        ],
        "recent_attendance": [
            {
                "id": r.id,
                "student_name": r.student.full_name if r.student else "",
                "student_code": r.student.student_code if r.student else "",
                "date": r.attendance_date.isoformat(),
                "session_type": r.session_type,
                "status": r.status,
            }
            for r in recent_atts
        ],
    }


@router.get("/analytics")
def get_analytics(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    course_id: Optional[int] = None,
    batch_id: Optional[int] = None,
    lab_id: Optional[int] = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    q = db.query(AttendanceRecord)
    if date_from:
        q = q.filter(AttendanceRecord.attendance_date >= datetime.strptime(date_from[:10], "%Y-%m-%d").date())
    if date_to:
        q = q.filter(AttendanceRecord.attendance_date <= datetime.strptime(date_to[:10], "%Y-%m-%d").date())
    if course_id:
        q = q.filter(AttendanceRecord.course_id == course_id)
    if batch_id:
        q = q.filter(AttendanceRecord.batch_id == batch_id)
    if lab_id:
        q = q.filter(AttendanceRecord.lab_id == lab_id)

    recs = q.order_by(AttendanceRecord.attendance_date.asc()).all()

    by_date = defaultdict(lambda: {"P": 0, "A": 0, "L": 0, "morning_P": 0, "afternoon_P": 0})
    by_student = defaultdict(list)

    for r in recs:
        d = r.attendance_date.isoformat()
        if r.status in ("P", "A", "L"):
            by_date[d][r.status] += 1
        if r.status in ("P", "L"):
            if r.session_type == "morning":
                by_date[d]["morning_P"] += 1
            else:
                by_date[d]["afternoon_P"] += 1
        by_student[r.student_id].append(r)

    daily_trend = [
        {
            "date": d,
            "present": vals["P"],
            "absent": vals["A"],
            "late": vals["L"],
            "morning_present": vals["morning_P"],
            "afternoon_present": vals["afternoon_P"],
        }
        for d, vals in sorted(by_date.items())
    ]

    student_rankings = []
    for sid, srecs in by_student.items():
        st = srecs[0].student
        p = sum(1 for r in srecs if r.status == "P")
        l = sum(1 for r in srecs if r.status == "L")
        a = sum(1 for r in srecs if r.status == "A")
        t = p + l + a
        pct = round(((p + l) / t * 100), 1) if t > 0 else 0.0
        student_rankings.append({
            "student_id": sid,
            "student_code": st.student_code if st else "",
            "full_name": st.full_name if st else "",
            "present": p,
            "late": l,
            "absent": a,
            "total": t,
            "percentage": pct,
        })

    student_rankings.sort(key=lambda x: x["percentage"], reverse=True)

    return {
        "daily_trend": daily_trend,
        "highest_attendance": student_rankings[:10],
        "lowest_attendance": sorted(student_rankings, key=lambda x: x["percentage"])[:10],
        "total_records": len(recs),
    }
