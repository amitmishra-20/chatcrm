import pytest
from app.database import Base, engine, SessionLocal
from app.models import User, Product, Conversation, Quotation, QuotationStatus
from app.security import hash_password


@pytest.fixture(scope="module")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_b2b_quotation_creation_and_response(db_session):
    import uuid
    uid = uuid.uuid4().hex[:6]
    # Setup 2 business users
    biz1 = User(
        user_id=f"biz1_{uid}",
        first_name="Business",
        last_name="One",
        email=f"biz1_{uid}@test.com",
        mobile_number=f"999{uid[:5]}1",
        password_hash=hash_password("Pass123!"),
        role="business",
        business_name="Biz One Inc",
        is_active=True,
    )
    biz2 = User(
        user_id=f"biz2_{uid}",
        first_name="Business",
        last_name="Two",
        email=f"biz2_{uid}@test.com",
        mobile_number=f"999{uid[:5]}2",
        password_hash=hash_password("Pass123!"),
        role="business",
        business_name="Biz Two LLC",
        is_active=True,
    )
    db_session.add(biz1)
    db_session.add(biz2)
    db_session.commit()
    db_session.refresh(biz1)
    db_session.refresh(biz2)

    # Product owned by biz1
    prod = Product(
        product_id="BIZ1-PROD-001",
        sku_code="BIZ1-PROD-001",
        business_id=biz1.id,
        name="Enterprise Widget",
        category="Hardware",
        unit_price=500.0,
        tax_percentage=18.0,
        available_quantity=50,
        status="active",
        description="Widget description",
    )
    db_session.add(prod)
    db_session.commit()
    db_session.refresh(prod)

    # Conversation between biz1 and biz2
    conv = Conversation(participant_1_id=biz1.id, participant_2_id=biz2.id)
    db_session.add(conv)
    db_session.commit()
    db_session.refresh(conv)

    # 1. Biz1 creates quotation in chat for Biz2
    quotation = Quotation(
        quotation_number="QTN-B2B-TEST-001",
        customer_id=biz2.id,
        business_id=biz1.id,
        discount=50.0,
        shipping_charges=20.0,
        tax_amount=90.0,
        total_value=560.0,
        validity_date="2026-12-31",
        status=QuotationStatus.SENT.value,
    )
    db_session.add(quotation)
    db_session.commit()
    db_session.refresh(quotation)

    assert quotation.customer_id == biz2.id
    assert quotation.business_id == biz1.id

    # 2. Biz2 (acting as customer recipient) responds to quotation (negotiate / accept)
    quotation.status = QuotationStatus.COUNTER_OFFER.value
    quotation.negotiation_comment = "Can we do 500?"
    db_session.commit()

    assert quotation.status == QuotationStatus.COUNTER_OFFER.value

    # Cleanup
    db_session.delete(quotation)
    db_session.delete(conv)
    db_session.delete(prod)
    db_session.delete(biz1)
    db_session.delete(biz2)
    db_session.commit()
