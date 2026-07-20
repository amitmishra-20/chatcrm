from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from urllib.parse import quote

from app.database import get_db
from app.deps import get_current_user
from app.models import User, Conversation
from sqlalchemy import or_

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.post("/sync")
def sync_phone_contacts(payload: dict, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """
    Sync phone contacts and find existing ChatCRM users.
    
    Payload: {
        "contacts": [
            {"name": "John Doe", "phone": "+919876543210", "email": "john@example.com"},
            ...
        ]
    }
    
    Returns: List of contacts with their ChatCRM user status
    """
    contacts = payload.get("contacts", [])
    if not contacts:
        raise HTTPException(status_code=400, detail="Contacts list is required")
    
    result = []
    
    for contact in contacts:
        phone = str(contact.get("phone", "")).strip()
        email = str(contact.get("email", "")).strip()
        name = str(contact.get("name", "Unknown")).strip()
        
        # Search for user by phone or email
        existing_user = None
        if phone:
            existing_user = db.query(User).filter(
                User.mobile_number.ilike(f"%{phone[-10:]}%"),  # Match last 10 digits
                User.is_active.is_(True)
            ).first()
        
        if not existing_user and email:
            existing_user = db.query(User).filter(
                User.email.ilike(email),
                User.is_active.is_(True)
            ).first()
        
        contact_data = {
            "name": name,
            "phone": phone,
            "email": email,
            "is_chatcrm_user": existing_user is not None,
            "user_id": existing_user.user_id if existing_user else None,
            "whatsapp_invite_url": None,
            "status": "exists" if existing_user else "not_found",
        }
        
        if not existing_user:
            # Generate WhatsApp invite link for non-ChatCRM users
            message = f"Hey {name}! Join me on ChatCRM - the best platform for business chat and orders. {quote('Download here: https://chatcrm.example.com')}"
            whatsapp_url = f"https://wa.me/{phone}?text={message}" if phone else None
            contact_data["whatsapp_invite_url"] = whatsapp_url
        
        result.append(contact_data)
    
    return {"contacts": result}


@router.post("/invite-to-whatsapp")
def invite_contact_to_whatsapp(
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """
    Generate a WhatsApp invite link for a contact.
    
    Payload: {
        "phone": "+919876543210",
        "name": "John Doe"
    }
    """
    phone = str(payload.get("phone", "")).strip()
    name = str(payload.get("name", "Friend")).strip()
    
    if not phone:
        raise HTTPException(status_code=400, detail="Phone number is required")
    
    # Create WhatsApp invite message
    app_name = "ChatCRM"
    app_url = "https://chatcrm.example.com"  # Replace with actual app URL
    message = f"Hey {name}! I'm inviting you to join me on {app_name}. It's a great platform for business communication, quotations, and order management. Download the app here: {app_url}"
    
    # Generate WhatsApp URL
    whatsapp_url = f"https://wa.me/{phone}?text={quote(message)}"
    
    return {
        "whatsapp_url": whatsapp_url,
        "message": message,
        "phone": phone,
        "status": "ready_to_send"
    }


@router.get("/status/{user_id}")
def get_contact_status(
    user_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get the status of a contact (online/offline/not_found).
    """
    contact = db.query(User).filter(
        User.user_id == user_id,
        User.is_active.is_(True)
    ).first()
    
    if not contact:
        return {"status": "not_found"}
    
    # Check if there's a conversation between current user and contact
    conversation = db.query(Conversation).filter(
        or_(
            (Conversation.participant_1_id == current_user.id) & (Conversation.participant_2_id == contact.id),
            (Conversation.participant_1_id == contact.id) & (Conversation.participant_2_id == current_user.id),
        )
    ).first()
    
    return {
        "status": "exists",
        "user_id": contact.user_id,
        "name": f"{contact.first_name} {contact.last_name}",
        "role": contact.role,
        "business_name": contact.business_name,
        "last_seen_online": contact.last_seen_online.isoformat() if contact.last_seen_online else None,
        "has_conversation": conversation is not None,
        "conversation_id": conversation.id if conversation else None,
    }
