import io
import os
import tempfile
import pytest
from fastapi.testclient import TestClient

# Use a temp SQLite DB for tests and disable live SMTP during automated tests
tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{tmp_db.name}"
os.environ["SMTP_HOST"] = ""
os.environ["SMTP_USER"] = ""
os.environ["SMTP_PASS"] = ""

from app.main import app  # noqa: E402
from app.database import Base, engine, SessionLocal  # noqa: E402
from app.seed import seed_initial_data  # noqa: E402


@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_initial_data(db)
    db.close()
    with TestClient(app) as c:
        yield c


def _login_with_otp(client: TestClient, identifier: str, password: str) -> str:
    step1 = client.post("/api/auth/login", json={"identifier": identifier, "password": password})
    assert step1.status_code == 200, step1.text
    body1 = step1.json()
    if body1.get("otp_required"):
        otp = body1["dev_otp"]
        step2 = client.post(
            "/api/auth/login",
            json={"identifier": identifier, "password": password, "otp_code": otp},
        )
        assert step2.status_code == 200, step2.text
        return step2.json()["access_token"]
    return body1["access_token"]


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.headers.get("x-frame-options") == "DENY"
    assert res.headers.get("x-content-type-options") == "nosniff"


def test_master_admin_and_add_admin_protection(client):
    owner_token = _login_with_otp(client, "safayetkhan2256@gmail.com", "@#443978982Sk")
    headers = {"Authorization": f"Bearer {owner_token}"}

    # Verify zero demo students exist initially
    students = client.get("/api/students", headers=headers).json()
    assert len(students) == 0

    # Add a simple admin
    add_res = client.post(
        "/api/academics/staff",
        headers=headers,
        json={"full_name": "Sub Admin", "email": "subadmin@test.local", "password": "SubAdmin@123", "role": "admin"},
    )
    assert add_res.status_code == 200, add_res.text

    # Sub-admin can login with OTP
    sub_token = _login_with_otp(client, "subadmin@test.local", "SubAdmin@123")
    sub_headers = {"Authorization": f"Bearer {sub_token}"}

    # Sub-admin cannot delete Owner (user id 1)
    del_owner = client.delete("/api/academics/staff/1", headers=sub_headers)
    assert del_owner.status_code == 403


def test_registration_otp_and_approval_flow(client):
    # 1. Send registration OTP
    otp_res = client.post("/api/auth/send-otp", json={"email": "sakib@test.local", "purpose": "register"})
    assert otp_res.status_code == 200, otp_res.text
    reg_otp = otp_res.json()["dev_otp"]

    # 2. Register new student via batch-01 link
    reg_res = client.post(
        "/api/auth/register/batch-01",
        json={
            "full_name": "সাকিব আল হাসান",
            "phone": "01999111222",
            "email": "sakib@test.local",
            "otp_code": reg_otp,
            "gender": "Male",
            "present_address": "ঢাকা",
            "emergency_contact": "01999000000",
            "password": "Password123",
            "confirm_password": "Password123",
        },
    )
    assert reg_res.status_code == 200, reg_res.text
    code = reg_res.json()["student_code"]

    # 3. Student cannot login before approval
    login_fail = client.post("/api/auth/login", json={"identifier": code, "password": "Password123"})
    assert login_fail.status_code == 403

    # 4. Owner approves student
    owner_token = _login_with_otp(client, "safayetkhan2256@gmail.com", "@#443978982Sk")
    headers = {"Authorization": f"Bearer {owner_token}"}
    students = client.get("/api/students?approval_status=pending", headers=headers).json()
    target = next(s for s in students if s["student_code"] == code)
    app_res = client.post(f"/api/students/{target['id']}/approve", headers=headers)
    assert app_res.status_code == 200

    # 5. Student can now login via student_code + Email OTP
    st_token = _login_with_otp(client, code, "Password123")
    me = client.get("/api/students/me/profile", headers={"Authorization": f"Bearer {st_token}"})
    assert me.status_code == 200
    assert me.json()["student_code"] == code


def test_morning_attendance_late_audit_and_export(client):
    owner_token = _login_with_otp(client, "safayetkhan2256@gmail.com", "@#443978982Sk")
    headers = {"Authorization": f"Bearer {owner_token}"}

    sheet = client.get("/api/attendance/sheet?attendance_date=2026-12-15&batch_id=1&session_type=morning", headers=headers).json()
    assert len(sheet["students"]) >= 1
    first_st = sheet["students"][0]["student_id"]

    sub_m = client.post(
        "/api/attendance/submit",
        headers=headers,
        json={
            "attendance_date": "2026-12-15",
            "course_id": sheet["course_id"],
            "batch_id": 1,
            "session_type": "morning",
            "records": [{"student_id": first_st, "status": "P"}],
        },
    )
    assert sub_m.status_code == 200, sub_m.text

    hist = client.get("/api/attendance/history?date_from=2026-12-15&date_to=2026-12-15", headers=headers).json()
    rec_to_edit = next(r for r in hist if r["student_id"] == first_st)
    upd = client.put(
        f"/api/attendance/records/{rec_to_edit['id']}",
        headers=headers,
        json={"status": "L", "arrival_time": "09:20", "reason": "দেরিতে উপস্থিত"},
    )
    assert upd.status_code == 200

    logs = client.get(f"/api/attendance/audit-logs?student_id={first_st}", headers=headers).json()
    assert len(logs) >= 1
    assert logs[0]["previous_status"] == "P"
    assert logs[0]["updated_status"] == "L"

    exp_csv = client.get("/api/data/export/students?format=csv", headers=headers)
    assert exp_csv.status_code == 200

    csv_bytes = b"full_name,phone,email\nTest Import,01755667788,imp@test.local\n"
    prev = client.post(
        "/api/data/import/preview",
        headers=headers,
        files={"file": ("students.csv", io.BytesIO(csv_bytes), "text/csv")},
    )
    assert prev.status_code == 200
    assert prev.json()["valid_count"] == 1
