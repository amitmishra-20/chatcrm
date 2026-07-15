import sys
import os
from pathlib import Path

# Add project root to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import User, UserRole
from app.security import hash_password

def create_admin(user_id: str, email: str, password: str, first_name: str = "System", last_name: str = "Admin"):
    user_id = user_id.strip()
    email = email.strip().lower()
    
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.user_id == user_id).first()
        if existing:
            print(f"Error: User with ID '{user_id}' already exists.")
            return
        
        existing_email = db.query(User).filter(User.email == email).first()
        if existing_email:
            print(f"Error: User with email '{email}' already exists.")
            return
            
        admin = User(
            user_id=user_id,
            first_name=first_name,
            last_name=last_name,
            mobile_number="0000000000",
            email=email,
            address="",
            password_hash=hash_password(password),
            role=UserRole.ADMIN.value,
            is_email_verified=True
        )
        db.add(admin)
        db.commit()
        print(f"Successfully created admin user: {user_id} ({email})")
    except Exception as e:
        print(f"Error: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    if len(sys.argv) < 4:
        print("Usage: python create_admin.py <username> <email> <password>")
        sys.exit(1)
    create_admin(sys.argv[1], sys.argv[2], sys.argv[3])
