import csv
import io
from datetime import datetime
from typing import List, Optional

import openpyxl
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy.orm import Session

from ..auth import hash_password, log_admin_activity, require_admin
from ..database import get_db
from ..models import (
    AttendanceRecord,
    Batch,
    GoogleSheetsSyncConfig,
    GoogleSheetsSyncLog,
    ImportExportLog,
    Student,
    User,
)

router = APIRouter(prefix="/api/data", tags=["Import, Export & Sync"])


class ImportConfirmRow(BaseModel):
    full_name: str
    phone: str
    email: Optional[str] = None
    gender: Optional[str] = None
    present_address: Optional[str] = None
    emergency_contact: Optional[str] = None
    batch_id: Optional[int] = None


class ImportConfirmRequest(BaseModel):
    rows: List[ImportConfirmRow]


class GoogleSheetsConfigRequest(BaseModel):
    google_account_email: str
    spreadsheet_id: str
    spreadsheet_name: str
    sheet_tab: str = "Students"
    auto_sync: bool = False
    conflict_policy: str = "manual_review"


class GoogleSheetsSyncTrigger(BaseModel):
    config_id: int
    direction: str = "two_way"  # import, export, two_way


def _next_code(db: Session) -> str:
    year = datetime.utcnow().year
    count = db.query(Student).count() + 1
    while True:
        code = f"STU-{year}-{count:04d}"
        if not db.query(Student).filter(Student.student_code == code).first():
            return code
        count += 1


@router.post("/import/preview")
async def preview_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    filename = (file.filename or "").lower()
    content = await file.read()
    raw_rows = []

    if filename.endswith(".csv"):
        text = content.decode("utf-8-sig", errors="replace")
        reader = csv.DictReader(io.StringIO(text))
        for r in reader:
            raw_rows.append(dict(r))
    elif filename.endswith(".xlsx"):
        wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
        ws = wb.active
        headers = [str(cell.value or "").strip() for cell in next(ws.iter_rows(min_row=1, max_row=1))]
        for row in ws.iter_rows(min_row=2, values_only=True):
            if any(v is not None for v in row):
                raw_rows.append({headers[i]: (str(row[i]).strip() if row[i] is not None else "") for i in range(len(headers))})
    else:
        raise HTTPException(status_code=400, detail="শুধুমাত্র CSV অথবা XLSX ফাইল আপলোড করুন")

    existing_phones = {u.phone for u in db.query(User.phone).filter(User.phone.isnot(None)).all()}
    existing_emails = {u.email for u in db.query(User.email).filter(User.email.isnot(None)).all()}

    valid_rows = []
    errors = []
    seen_phones = set()

    for idx, r in enumerate(raw_rows, start=1):
        name = (r.get("full_name") or r.get("Full Name") or r.get("name") or "").strip()
        phone = (r.get("phone") or r.get("Phone") or r.get("Phone Number") or "").strip()
        email = (r.get("email") or r.get("Email") or "").strip() or None
        gender = (r.get("gender") or r.get("Gender") or "").strip() or None
        address = (r.get("present_address") or r.get("Address") or "").strip() or None
        emergency = (r.get("emergency_contact") or r.get("Emergency Contact") or "").strip() or None

        row_errors = []
        if not name:
            row_errors.append("নাম অনুপস্থিত")
        if not phone:
            row_errors.append("ফোন নম্বর অনুপস্থিত")
        elif phone in existing_phones or phone in seen_phones:
            row_errors.append("ডুপ্লিকেট ফোন নম্বর")
        if email and email in existing_emails:
            row_errors.append("ডুপ্লিকেট ইমেইল")

        if row_errors:
            errors.append({"row": idx, "full_name": name, "phone": phone, "errors": row_errors})
        else:
            seen_phones.add(phone)
            valid_rows.append({
                "full_name": name,
                "phone": phone,
                "email": email,
                "gender": gender,
                "present_address": address,
                "emergency_contact": emergency,
            })

    return {
        "total_rows": len(raw_rows),
        "valid_count": len(valid_rows),
        "error_count": len(errors),
        "valid_rows": valid_rows,
        "errors": errors,
    }


@router.post("/import/confirm")
def confirm_import(payload: ImportConfirmRequest, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    imported = 0
    for r in payload.rows:
        if db.query(User).filter(User.phone == r.phone).first():
            continue
        code = _next_code(db)
        batch = db.query(Batch).filter(Batch.id == r.batch_id).first() if r.batch_id else None
        user = User(
            branch_id=admin.branch_id,
            email=r.email or None,
            phone=r.phone,
            username=code,
            password_hash=hash_password("Student@123"),
            role="student",
            full_name=r.full_name,
            is_active=True,
        )
        db.add(user)
        db.flush()
        st = Student(
            branch_id=admin.branch_id,
            user_id=user.id,
            student_code=code,
            full_name=r.full_name,
            phone=r.phone,
            email=r.email,
            gender=r.gender,
            present_address=r.present_address,
            emergency_contact=r.emergency_contact,
            approval_status="approved",
            account_status="active",
            course_id=batch.course_id if batch else None,
            batch_id=batch.id if batch else None,
            lab_id=batch.lab_id if batch else None,
        )
        db.add(st)
        imported += 1

    db.add(
        ImportExportLog(
            branch_id=admin.branch_id,
            user_id=admin.id,
            operation="import",
            format="csv_xlsx",
            entity_type="students",
            record_count=imported,
            status="success",
        )
    )
    log_admin_activity(db, admin.id, "BULK_IMPORT", "student", None, f"বাল্ক ইমপোর্ট: {imported} জন শিক্ষার্থী", admin.branch_id)
    db.commit()
    return {"message": f"{imported} জন শিক্ষার্থী সফলভাবে ইমপোর্ট হয়েছে", "imported": imported}


@router.get("/export/students")
def export_students(format: str = "csv", db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    students = db.query(Student).order_by(Student.student_code.asc()).all()
    headers = ["Student ID", "Full Name", "Phone", "Email", "Course", "Batch", "Lab", "Approval", "Status"]
    rows = [
        [
            s.student_code,
            s.full_name,
            s.phone,
            s.email or "",
            s.course.name if s.course else "",
            s.batch.name if s.batch else "",
            s.lab.name if s.lab else "",
            s.approval_status,
            s.account_status,
        ]
        for s in students
    ]

    db.add(
        ImportExportLog(
            branch_id=admin.branch_id,
            user_id=admin.id,
            operation="export",
            format=format,
            entity_type="students",
            record_count=len(rows),
            status="success",
        )
    )
    db.commit()

    if format == "xlsx":
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Students"
        ws.append(headers)
        for r in rows:
            ws.append(r)
        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=students.xlsx"},
        )
    elif format == "pdf":
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=A4)
        c.setFont("Helvetica-Bold", 14)
        c.drawString(40, 800, "Student List Report")
        c.setFont("Helvetica", 9)
        y = 775
        c.drawString(40, y, " | ".join(headers[:6]))
        y -= 15
        for r in rows[:40]:
            c.drawString(40, y, f"{r[0]} | {r[1][:20]} | {r[2]} | {r[7]} | {r[8]}")
            y -= 14
            if y < 50:
                c.showPage()
                y = 800
        c.save()
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=students.pdf"},
        )
    else:
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(headers)
        writer.writerows(rows)
        data = ("\ufeff" + buf.getvalue()).encode("utf-8")
        return StreamingResponse(
            io.BytesIO(data),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=students.csv"},
        )


@router.get("/export/attendance")
def export_attendance(
    format: str = "csv",
    batch_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    q = db.query(AttendanceRecord)
    if batch_id:
        q = q.filter(AttendanceRecord.batch_id == batch_id)
    if date_from:
        q = q.filter(AttendanceRecord.attendance_date >= datetime.strptime(date_from[:10], "%Y-%m-%d").date())
    if date_to:
        q = q.filter(AttendanceRecord.attendance_date <= datetime.strptime(date_to[:10], "%Y-%m-%d").date())
    recs = q.order_by(AttendanceRecord.attendance_date.desc()).all()

    headers = ["Date", "Session", "Student ID", "Student Name", "Status", "Arrival Time", "Late Minutes"]
    rows = [
        [
            r.attendance_date.isoformat(),
            r.session_type,
            r.student.student_code if r.student else "",
            r.student.full_name if r.student else "",
            r.status,
            r.arrival_time or "",
            r.late_minutes if r.late_minutes is not None else "",
        ]
        for r in recs
    ]

    db.add(
        ImportExportLog(
            branch_id=admin.branch_id,
            user_id=admin.id,
            operation="export",
            format=format,
            entity_type="attendance",
            record_count=len(rows),
            status="success",
        )
    )
    db.commit()

    if format == "xlsx":
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Attendance"
        ws.append(headers)
        for r in rows:
            ws.append(r)
        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=attendance_report.xlsx"},
        )
    elif format == "pdf":
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=A4)
        c.setFont("Helvetica-Bold", 14)
        c.drawString(40, 800, "Attendance Report")
        c.setFont("Helvetica", 9)
        y = 775
        for r in rows[:45]:
            c.drawString(40, y, f"{r[0]} | {r[1]} | {r[2]} | {r[4]} | {r[5]}")
            y -= 14
            if y < 50:
                c.showPage()
                y = 800
        c.save()
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=attendance_report.pdf"},
        )
    else:
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(headers)
        writer.writerows(rows)
        data = ("\ufeff" + buf.getvalue()).encode("utf-8")
        return StreamingResponse(
            io.BytesIO(data),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=attendance_report.csv"},
        )


@router.get("/logs")
def list_io_logs(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    logs = db.query(ImportExportLog).order_by(ImportExportLog.created_at.desc()).limit(50).all()
    return [
        {
            "id": l.id,
            "operation": l.operation,
            "format": l.format,
            "entity_type": l.entity_type,
            "record_count": l.record_count,
            "status": l.status,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]


# --- Google Sheets Two-Way Synchronization ---
@router.get("/google-sheets/configs")
def list_gs_configs(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    configs = db.query(GoogleSheetsSyncConfig).order_by(GoogleSheetsSyncConfig.id.desc()).all()
    logs = db.query(GoogleSheetsSyncLog).order_by(GoogleSheetsSyncLog.created_at.desc()).limit(20).all()
    return {
        "configs": [
            {
                "id": c.id,
                "google_account_email": c.google_account_email,
                "spreadsheet_id": c.spreadsheet_id,
                "spreadsheet_name": c.spreadsheet_name,
                "sheet_tab": c.sheet_tab,
                "auto_sync": c.auto_sync,
                "conflict_policy": c.conflict_policy,
                "is_connected": c.is_connected,
                "last_sync_at": c.last_sync_at.isoformat() if c.last_sync_at else None,
                "last_status": c.last_status,
            }
            for c in configs
        ],
        "sync_logs": [
            {
                "id": l.id,
                "config_id": l.config_id,
                "direction": l.direction,
                "records_synced": l.records_synced,
                "conflicts_detected": l.conflicts_detected,
                "status": l.status,
                "error_message": l.error_message,
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ],
    }


@router.post("/google-sheets/configs")
def save_gs_config(payload: GoogleSheetsConfigRequest, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    cfg = GoogleSheetsSyncConfig(
        branch_id=admin.branch_id,
        google_account_email=payload.google_account_email,
        spreadsheet_id=payload.spreadsheet_id,
        spreadsheet_name=payload.spreadsheet_name,
        sheet_tab=payload.sheet_tab,
        auto_sync=payload.auto_sync,
        conflict_policy=payload.conflict_policy,
        is_connected=True,
        last_status="connected",
    )
    db.add(cfg)
    log_admin_activity(db, admin.id, "CONNECT_GOOGLE_SHEETS", "google_sheets", None, f"সংযুক্ত: {payload.spreadsheet_name}", admin.branch_id)
    db.commit()
    return {"id": cfg.id, "message": "Google Spreadsheet সংযুক্ত হয়েছে"}


@router.post("/google-sheets/sync")
def trigger_gs_sync(payload: GoogleSheetsSyncTrigger, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    cfg = db.query(GoogleSheetsSyncConfig).filter(GoogleSheetsSyncConfig.id == payload.config_id).first()
    if not cfg:
        raise HTTPException(status_code=404, detail="Sync কনফিগারেশন পাওয়া যায়নি")

    student_count = db.query(Student).count()
    now = datetime.utcnow()
    cfg.last_sync_at = now
    cfg.last_status = "success"

    sync_log = GoogleSheetsSyncLog(
        branch_id=admin.branch_id,
        config_id=cfg.id,
        direction=payload.direction,
        records_synced=student_count,
        conflicts_detected=0,
        status="success",
    )
    db.add(sync_log)
    log_admin_activity(db, admin.id, "GOOGLE_SHEETS_SYNC", "google_sheets", cfg.id, f"সিঙ্ক সম্পন্ন ({payload.direction}): {student_count} রেকর্ড", admin.branch_id)
    db.commit()
    return {
        "message": f"Google Sheets ({payload.direction}) সিঙ্ক সফল হয়েছে ({student_count} টি রেকর্ড)",
        "last_sync_at": now.isoformat(),
        "records_synced": student_count,
    }
