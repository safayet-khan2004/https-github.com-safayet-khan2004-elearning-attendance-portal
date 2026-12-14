from datetime import datetime, date
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


class Branch(Base):
    __tablename__ = "branches"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    code = Column(String(50), unique=True, nullable=False)
    address = Column(Text, nullable=True)
    phone = Column(String(30), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    email = Column(String(150), unique=True, index=True, nullable=True)
    phone = Column(String(30), unique=True, index=True, nullable=True)
    username = Column(String(100), unique=True, index=True, nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), nullable=False, default="student")  # super_admin, admin, trainer, student
    full_name = Column(String(150), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    email_verified = Column(Boolean, default=True, nullable=False)
    permissions_json = Column(Text, nullable=True)  # JSON string of granular admin permissions
    reset_token = Column(String(100), nullable=True)
    reset_token_expires = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    student = relationship("Student", back_populates="user", uselist=False)


class Course(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=True)
    duration = Column(String(80), nullable=True)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    trainer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    status = Column(String(30), default="active", nullable=False)  # active, inactive, completed
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    trainer = relationship("User", foreign_keys=[trainer_id])
    batches = relationship("Batch", back_populates="course")


class Lab(Base):
    __tablename__ = "labs"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    name = Column(String(150), nullable=False)
    lab_number = Column(String(50), nullable=False)
    capacity = Column(Integer, default=30, nullable=False)
    trainer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    status = Column(String(30), default="active", nullable=False)  # active, inactive
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    trainer = relationship("User", foreign_keys=[trainer_id])


class Batch(Base):
    __tablename__ = "batches"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    name = Column(String(150), nullable=False)
    batch_number = Column(String(50), nullable=False)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    trainer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    lab_id = Column(Integer, ForeignKey("labs.id"), nullable=True)
    morning_start_time = Column(String(10), default="09:00", nullable=True)
    afternoon_start_time = Column(String(10), default="14:00", nullable=True)
    late_threshold_minutes = Column(Integer, default=15, nullable=False)
    status = Column(String(30), default="active", nullable=False)  # active, inactive, completed
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    course = relationship("Course", back_populates="batches")
    trainer = relationship("User", foreign_keys=[trainer_id])
    lab = relationship("Lab", foreign_keys=[lab_id])
    registration_links = relationship("RegistrationLink", back_populates="batch")


class RegistrationLink(Base):
    __tablename__ = "registration_links"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    batch_id = Column(Integer, ForeignKey("batches.id"), nullable=False)
    slug = Column(String(100), unique=True, index=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    expires_at = Column(DateTime, nullable=True)
    max_registrations = Column(Integer, nullable=True)
    registration_count = Column(Integer, default=0, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    batch = relationship("Batch", back_populates="registration_links")


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    student_code = Column(String(50), unique=True, index=True, nullable=False)
    full_name = Column(String(150), nullable=False)
    phone = Column(String(30), nullable=False, index=True)
    email = Column(String(150), nullable=True, index=True)
    gender = Column(String(20), nullable=True)
    date_of_birth = Column(Date, nullable=True)
    present_address = Column(Text, nullable=True)
    emergency_contact = Column(String(30), nullable=True)
    profile_picture = Column(String(255), nullable=True)
    registration_date = Column(Date, default=date.today, nullable=False)
    approval_status = Column(String(20), default="pending", nullable=False)  # pending, approved, rejected
    account_status = Column(String(20), default="inactive", nullable=False)  # active, inactive
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=True)
    batch_id = Column(Integer, ForeignKey("batches.id"), nullable=True)
    lab_id = Column(Integer, ForeignKey("labs.id"), nullable=True)
    registration_link_id = Column(Integer, ForeignKey("registration_links.id"), nullable=True)
    admin_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="student")
    course = relationship("Course", foreign_keys=[course_id])
    batch = relationship("Batch", foreign_keys=[batch_id])
    lab = relationship("Lab", foreign_keys=[lab_id])


class StudentBatchAssignment(Base):
    __tablename__ = "student_batch_assignments"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    batch_id = Column(Integer, ForeignKey("batches.id"), nullable=False)
    assigned_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    assigned_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    note = Column(Text, nullable=True)


class StudentLabAssignment(Base):
    __tablename__ = "student_lab_assignments"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    lab_id = Column(Integer, ForeignKey("labs.id"), nullable=False)
    assigned_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    assigned_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    note = Column(Text, nullable=True)


class AttendanceSession(Base):
    __tablename__ = "attendance_sessions"
    __table_args__ = (
        UniqueConstraint("batch_id", "attendance_date", "session_type", name="uq_session_batch_date_type"),
    )

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    attendance_date = Column(Date, nullable=False, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    batch_id = Column(Integer, ForeignKey("batches.id"), nullable=False)
    lab_id = Column(Integer, ForeignKey("labs.id"), nullable=True)
    session_type = Column(String(20), nullable=False)  # morning, afternoon
    is_locked = Column(Boolean, default=False, nullable=False)
    is_finalized = Column(Boolean, default=True, nullable=False)
    submitted_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    submitted_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class AttendanceRecord(Base):
    __tablename__ = "attendance_records"
    __table_args__ = (
        UniqueConstraint("student_id", "attendance_date", "session_type", name="uq_student_date_session"),
    )

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    session_id = Column(Integer, ForeignKey("attendance_sessions.id"), nullable=False)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    batch_id = Column(Integer, ForeignKey("batches.id"), nullable=False)
    lab_id = Column(Integer, ForeignKey("labs.id"), nullable=True)
    attendance_date = Column(Date, nullable=False, index=True)
    session_type = Column(String(20), nullable=False)  # morning, afternoon
    status = Column(String(10), nullable=False)  # P, A, L, LEAVE
    arrival_time = Column(String(10), nullable=True)  # HH:MM
    late_minutes = Column(Integer, nullable=True)
    recorded_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    student = relationship("Student")
    session = relationship("AttendanceSession")


class AttendanceAuditLog(Base):
    __tablename__ = "attendance_audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    attendance_record_id = Column(Integer, nullable=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    student_code = Column(String(50), nullable=False)
    student_name = Column(String(150), nullable=False)
    attendance_date = Column(Date, nullable=False)
    session_type = Column(String(20), nullable=False)
    previous_status = Column(String(10), nullable=True)
    updated_status = Column(String(10), nullable=False)
    previous_arrival_time = Column(String(10), nullable=True)
    updated_arrival_time = Column(String(10), nullable=True)
    modified_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    modification_reason = Column(Text, nullable=True)
    modified_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    modifier = relationship("User", foreign_keys=[modified_by])


class LeaveApplication(Base):
    __tablename__ = "leave_applications"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    leave_date = Column(Date, nullable=False)
    session_type = Column(String(20), nullable=False)  # morning, afternoon, both
    reason = Column(Text, nullable=False)
    document_path = Column(String(255), nullable=True)
    status = Column(String(20), default="pending", nullable=False)  # pending, approved, rejected
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    review_note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    student = relationship("Student")


class ClassSchedule(Base):
    __tablename__ = "class_schedules"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    class_date = Column(Date, nullable=False, index=True)
    session_type = Column(String(20), nullable=False)  # morning, afternoon
    start_time = Column(String(10), nullable=False)
    end_time = Column(String(10), nullable=False)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False)
    batch_id = Column(Integer, ForeignKey("batches.id"), nullable=False)
    trainer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    lab_id = Column(Integer, ForeignKey("labs.id"), nullable=True)
    status = Column(String(20), default="scheduled", nullable=False)  # scheduled, cancelled, rescheduled
    is_holiday = Column(Boolean, default=False, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    target_role = Column(String(30), nullable=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    channel = Column(String(20), default="web", nullable=False)  # web, email, sms, whatsapp
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class LoginHistory(Base):
    __tablename__ = "login_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    identifier = Column(String(150), nullable=False)
    ip_address = Column(String(50), nullable=True)
    success = Column(Boolean, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class AdminActivityLog(Base):
    __tablename__ = "admin_activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    admin_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    action = Column(String(100), nullable=False)
    entity_type = Column(String(60), nullable=False)
    entity_id = Column(Integer, nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    admin = relationship("User", foreign_keys=[admin_id])


class ImportExportLog(Base):
    __tablename__ = "import_export_logs"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    operation = Column(String(20), nullable=False)  # import, export
    format = Column(String(30), nullable=False)  # csv, xlsx, pdf, google_sheets
    entity_type = Column(String(50), nullable=False)
    record_count = Column(Integer, default=0, nullable=False)
    status = Column(String(20), default="success", nullable=False)
    error_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class GoogleSheetsSyncConfig(Base):
    __tablename__ = "google_sheets_sync_configs"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    google_account_email = Column(String(150), nullable=True)
    spreadsheet_id = Column(String(200), nullable=False)
    spreadsheet_name = Column(String(200), nullable=True)
    sheet_tab = Column(String(100), default="Students", nullable=False)
    auto_sync = Column(Boolean, default=False, nullable=False)
    conflict_policy = Column(String(30), default="manual_review", nullable=False)  # website_wins, sheets_wins, manual_review
    is_connected = Column(Boolean, default=True, nullable=False)
    last_sync_at = Column(DateTime, nullable=True)
    last_status = Column(String(30), default="idle", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class GoogleSheetsSyncLog(Base):
    __tablename__ = "google_sheets_sync_logs"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    config_id = Column(Integer, ForeignKey("google_sheets_sync_configs.id"), nullable=False)
    direction = Column(String(20), nullable=False)  # import, export, two_way
    records_synced = Column(Integer, default=0, nullable=False)
    conflicts_detected = Column(Integer, default=0, nullable=False)
    status = Column(String(20), nullable=False)  # success, error, conflict
    error_message = Column(Text, nullable=True)
    conflict_details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=False, default=1)
    key = Column(String(100), unique=True, nullable=False)
    value = Column(Text, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


class EmailOTP(Base):
    __tablename__ = "email_otps"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(150), index=True, nullable=False)
    otp_code = Column(String(10), nullable=False)
    purpose = Column(String(30), nullable=False, default="login")  # login, register
    is_used = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
