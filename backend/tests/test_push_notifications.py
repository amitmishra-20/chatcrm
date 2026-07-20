import json
from app.database import Base, engine, SessionLocal
from app.config import settings
from app.models import PushSubscription, PendingPushNotification, User
from app.services import format_clean_preview, push_notification, push_clear_notification
from app.webpush import flush_offline_push_queue

def test_vapid_key_configuration():
    assert settings.VAPID_PUBLIC_KEY != ""
    assert settings.VAPID_PRIVATE_KEY != ""
    assert len(settings.VAPID_PUBLIC_KEY) > 50

def test_format_clean_preview():
    # Plain text
    assert format_clean_preview("Hello from user", "text") == "Hello from user"
    
    # JSON formatted text
    json_text = json.dumps({"text": "Hello inside JSON", "type": "text"})
    assert format_clean_preview(json_text, "text") == "Hello inside JSON"
    
    # Quotation payload
    json_qtn = json.dumps({"quotation_number": "QTN-20260721-000001", "total_value": 2500.75})
    assert "QTN-20260721-000001" in format_clean_preview(json_qtn, "quotation")
    assert "2500.75" in format_clean_preview(json_qtn, "quotation")
    
    # Media types
    assert format_clean_preview("file.jpg", "image") == "📷 Photo"
    assert format_clean_preview("file.mp3", "audio") == "🎤 Voice message"
    assert format_clean_preview("doc.pdf", "file") == "📎 Attachment"

def test_database_push_models_and_offline_queue():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        user = db.query(User).first()
        if user:
            # Test queuing offline notification
            pending = PendingPushNotification(
                user_id=user.id,
                payload_json=json.dumps({"title": "Test", "body": "Offline payload"}),
                status="pending",
                attempts=0
            )
            db.add(pending)
            db.commit()
            
            assert pending.id is not None
            assert pending.status == "pending"
            
            # Clean up test row
            db.delete(pending)
            db.commit()
    finally:
        db.close()
