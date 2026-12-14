from datetime import date, timedelta
from sqlalchemy.orm import Session

from .auth import hash_password
from .models import (
    Batch,
    Branch,
    Course,
    Lab,
    RegistrationLink,
    SystemSetting,
    User,
)


def seed_initial_data(db: Session):
    if db.query(Branch).first():
        return

    branch = Branch(
        name="মূল শাখা (Main Branch)",
        code="MAIN-01",
        address="ঢাকা, বাংলাদেশ",
        phone="01700000000",
        is_active=True,
    )
    db.add(branch)
    db.flush()

    # Master Admin (Owner) - cannot be removed by other admins
    master_admin = User(
        branch_id=branch.id,
        email="safayetkhan2256@gmail.com",
        phone=None,
        username="safayetkhan2256@gmail.com",
        password_hash=hash_password("@#443978982Sk"),
        role="super_admin",
        full_name="Safayet Khan (Owner)",
        is_active=True,
        email_verified=True,
    )
    db.add(master_admin)
    db.flush()

    course1 = Course(
        branch_id=branch.id,
        name="ওয়েব ডেভেলপমেন্ট (Full Stack)",
        description="আধুনিক HTML, CSS, React ও Python FastAPI কোর্স",
        duration="৬ মাস",
        start_date=date.today() - timedelta(days=30),
        end_date=date.today() + timedelta(days=150),
        trainer_id=master_admin.id,
        status="active",
    )
    course2 = Course(
        branch_id=branch.id,
        name="গ্রাফিক্স ও UI/UX ডিজাইন",
        description="ফটোশপ, ইলাস্ট্রেটর এবং ফিগমা প্রফেশনাল কোর্স",
        duration="৪ মাস",
        start_date=date.today() - timedelta(days=15),
        end_date=date.today() + timedelta(days=105),
        trainer_id=master_admin.id,
        status="active",
    )
    db.add_all([course1, course2])
    db.flush()

    lab1 = Lab(
        branch_id=branch.id,
        name="Lab A",
        lab_number="LAB-A",
        capacity=30,
        trainer_id=master_admin.id,
        status="active",
    )
    lab2 = Lab(
        branch_id=branch.id,
        name="Lab B",
        lab_number="LAB-B",
        capacity=30,
        trainer_id=master_admin.id,
        status="active",
    )
    lab3 = Lab(
        branch_id=branch.id,
        name="Lab C",
        lab_number="LAB-C",
        capacity=30,
        trainer_id=master_admin.id,
        status="active",
    )
    lab4 = Lab(
        branch_id=branch.id,
        name="AI Lab",
        lab_number="AI-LAB",
        capacity=25,
        trainer_id=master_admin.id,
        status="active",
    )
    db.add_all([lab1, lab2, lab3, lab4])
    db.flush()

    batch1 = Batch(
        branch_id=branch.id,
        course_id=course1.id,
        name="ওয়েব ডেভেলপমেন্ট ব্যাচ-০১",
        batch_number="BATCH-01",
        start_date=date.today() - timedelta(days=30),
        end_date=date.today() + timedelta(days=150),
        trainer_id=master_admin.id,
        lab_id=lab1.id,
        morning_start_time="09:00",
        afternoon_start_time="14:00",
        late_threshold_minutes=15,
        status="active",
    )
    batch2 = Batch(
        branch_id=branch.id,
        course_id=course2.id,
        name="গ্রাফিক্স ডিজাইন ব্যাচ-০২",
        batch_number="BATCH-02",
        start_date=date.today() - timedelta(days=15),
        end_date=date.today() + timedelta(days=105),
        trainer_id=master_admin.id,
        lab_id=lab2.id,
        morning_start_time="09:00",
        afternoon_start_time="14:00",
        late_threshold_minutes=15,
        status="active",
    )
    db.add_all([batch1, batch2])
    db.flush()

    link1 = RegistrationLink(
        branch_id=branch.id,
        batch_id=batch1.id,
        slug="batch-01",
        is_active=True,
        max_registrations=40,
        registration_count=0,
        created_by=master_admin.id,
    )
    link2 = RegistrationLink(
        branch_id=branch.id,
        batch_id=batch2.id,
        slug="batch-02",
        is_active=True,
        max_registrations=30,
        registration_count=0,
        created_by=master_admin.id,
    )
    db.add_all([link1, link2])
    db.flush()

    settings = [
        ("institute_name", "E-learnig & Earning Ltd."),
        ("min_attendance_percentage", "80"),
        ("default_late_threshold", "15"),
    ]
    for k, v in settings:
        db.add(SystemSetting(branch_id=branch.id, key=k, value=v))

    db.commit()
