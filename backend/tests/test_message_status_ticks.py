import pytest
from datetime import datetime
from app.database import Base, engine, SessionLocal
from app.models import User, Conversation, Message
from app.routers.chat import determine_message_status, manager
from app.security import hash_password


@pytest.fixture(scope="module")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_whatsapp_message_status_ticks(db_session):
    import uuid
    uid = uuid.uuid4().hex[:6]

    u1 = User(
        user_id=f"tick_u1_{uid}",
        first_name="Sender",
        last_name="Test",
        email=f"tick_u1_{uid}@test.com",
        mobile_number=f"777{uid[:5]}1",
        password_hash=hash_password("Pass123!"),
        role="customer",
        is_active=True,
    )
    u2 = User(
        user_id=f"tick_u2_{uid}",
        first_name="Receiver",
        last_name="Test",
        email=f"tick_u2_{uid}@test.com",
        mobile_number=f"777{uid[:5]}2",
        password_hash=hash_password("Pass123!"),
        role="business",
        is_active=True,
    )
    db_session.add(u1)
    db_session.add(u2)
    db_session.commit()

    conv = Conversation(participant_1_id=u1.id, participant_2_id=u2.id)
    db_session.add(conv)
    db_session.commit()

    # 1. Receiver offline (not connected, no active sessions) -> "sent" (Single Grey Tick)
    status_sent, deliv, read = determine_message_status(db_session, conv.id, u2.id)
    assert status_sent == "sent"

    # 2. Receiver online in system -> "delivered" (Double Grey Tick)
    class DummyWS:
        pass
    dummy_ws = DummyWS()
    manager.user_sockets[u2.id].add(dummy_ws)

    status_delivered, deliv, read = determine_message_status(db_session, conv.id, u2.id)
    assert status_delivered == "delivered"
    assert deliv is not None

    # 3. Receiver inside chat room -> "read" (Blue Double Tick)
    manager.online_users[conv.id].add(u2.id)
    status_read, deliv, read = determine_message_status(db_session, conv.id, u2.id)
    assert status_read == "read"
    assert read is not None

    # Clean up manager & DB
    manager.online_users[conv.id].discard(u2.id)
    manager.user_sockets[u2.id].discard(dummy_ws)
    db_session.delete(conv)
    db_session.delete(u1)
    db_session.delete(u2)
    db_session.commit()
