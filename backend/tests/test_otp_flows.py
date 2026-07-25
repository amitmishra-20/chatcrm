import pytest
from app.database import Base, engine, SessionLocal
from app.models import User, EmailOTP, UserOTP
from app.services import create_and_send_email_otp, send_password_reset_otp_email, verify_email_otp
from app.security import hash_password


@pytest.fixture(scope="module")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_email_otp_creation_and_password_reset_flow(db_session):
    import uuid
    uid = uuid.uuid4().hex[:6]
    test_email = f"otp_user_{uid}@test.com"

    # 1. Create and send email OTP
    res = create_and_send_email_otp(db_session, test_email, "Test OTP User")
    assert "otp_code" in res
    assert len(res["otp_code"]) == 6
    assert isinstance(res["email_sent"], bool)

    # 2. Verify email OTP code
    verified = verify_email_otp(db_session, test_email, res["otp_code"])
    assert verified is True

    # 3. Password reset OTP email helper test
    reset_otp_sent = send_password_reset_otp_email(test_email, "Test OTP User", "654321")
    assert isinstance(reset_otp_sent, bool)

    # Cleanup
    db_session.query(EmailOTP).filter(EmailOTP.email == test_email).delete()
    db_session.commit()
