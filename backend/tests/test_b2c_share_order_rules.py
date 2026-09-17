import asyncio
import uuid

import pytest
from fastapi import HTTPException

from app.database import Base, engine, SessionLocal
from app.models import Conversation, User
from app.security import hash_password
from app.schemas import DirectOrderCreateInput, DirectOrderItemIn
from app.routers.orders import create_direct_order


@pytest.fixture(scope="module")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _direct_payload(product_id: int, customer_id: int) -> DirectOrderCreateInput:
    return DirectOrderCreateInput(
        customer_id=customer_id,
        delivery_address="1 Test Street, Testville",
        items=[DirectOrderItemIn(product_id=product_id, quantity=1)],
    )


def _cleanup(db, *rows):
    from app.models import Invoice, Notification, Order, StockAdjustmentLog
    from app.models import Quotation, QuotationItem

    for row in rows:
        if isinstance(row, Order):
            inv = db.query(Invoice).filter(Invoice.order_id == row.id).first()
            if inv:
                db.delete(inv)
            if row.quotation_id:
                db.query(QuotationItem).filter(QuotationItem.quotation_id == row.quotation_id).delete()
                q = db.query(Quotation).filter(Quotation.id == row.quotation_id).first()
                if q:
                    db.delete(q)
        db.delete(row)
    db.query(Notification).delete()
    db.query(StockAdjustmentLog).delete()
    db.commit()


def test_customer_cannot_create_direct_order(db_session):
    uid = uuid.uuid4().hex[:6]
    from app.models import Product

    biz = User(
        user_id=f"biz_cust_{uid}", first_name="B", last_name="S", email=f"biz_cust_{uid}@t.com",
        mobile_number=f"770{uid[:5]}1", password_hash=hash_password("Pass123!"),
        role="business", business_name="Owner Co", is_active=True,
    )
    cust = User(
        user_id=f"cust_{uid}", first_name="C", last_name="B", email=f"cust_{uid}@t.com",
        mobile_number=f"770{uid[:5]}2", password_hash=hash_password("Pass123!"),
        role="customer", is_active=True,
    )
    db_session.add_all([biz, cust])
    db_session.commit()
    db_session.refresh(biz)
    db_session.refresh(cust)

    prod = Product(
        product_id=f"P-{uid}", sku_code=f"SKU-{uid}", business_id=biz.id, name="Shared Widget",
        category="General", unit_price=100.0, tax_percentage=0.0, available_quantity=10,
        status="active", description="Test product",
    )
    db_session.add(prod)
    db_session.commit()
    db_session.refresh(prod)

    with pytest.raises(HTTPException) as exc_info:
        create_direct_order(
            payload=_direct_payload(prod.id, cust.id),
            db=db_session,
            user=cust,
        )
    assert exc_info.value.status_code == 403

    _cleanup(db_session, cust, biz, prod)


def test_business_cannot_create_order_on_shared_product(db_session):
    uid = uuid.uuid4().hex[:6]
    from app.models import Product

    owner = User(
        user_id=f"own_{uid}", first_name="O", last_name="W", email=f"own_{uid}@t.com",
        mobile_number=f"880{uid[:5]}1", password_hash=hash_password("Pass123!"),
        role="business", business_name="Owner LLP", is_active=True,
    )
    receiver = User(
        user_id=f"recv_{uid}", first_name="R", last_name="V", email=f"recv_{uid}@t.com",
        mobile_number=f"880{uid[:5]}2", password_hash=hash_password("Pass123!"),
        role="business", business_name="Receiver LLC", is_active=True,
    )
    db_session.add_all([owner, receiver])
    db_session.commit()
    db_session.refresh(owner)
    db_session.refresh(receiver)

    prod = Product(
        product_id=f"SP-{uid}", sku_code=f"SKU-{uid}", business_id=owner.id, name="Shared Part",
        category="General", unit_price=100.0, tax_percentage=0.0, available_quantity=10,
        status="active", description="Test product",
    )
    db_session.add(prod)
    db_session.commit()
    db_session.refresh(prod)

    # Receiver (who only got the product card shared in chat) must NOT be able to sell owner's product
    with pytest.raises(HTTPException) as exc_info:
        create_direct_order(
            payload=_direct_payload(prod.id, receiver.id),
            db=db_session,
            user=receiver,
        )
    assert exc_info.value.status_code == 403

    _cleanup(db_session, receiver, owner, prod)


def test_product_owner_can_create_direct_order(db_session):
    uid = uuid.uuid4().hex[:6]
    from app.models import Product

    biz = User(
        user_id=f"bo_{uid}", first_name="B", last_name="O", email=f"bo_{uid}@t.com",
        mobile_number=f"990{uid[:5]}1", password_hash=hash_password("Pass123!"),
        role="business", business_name="Seller Inc", is_active=True,
    )
    cust = User(
        user_id=f"bc_{uid}", first_name="B", last_name="C", email=f"bc_{uid}@t.com",
        mobile_number=f"990{uid[:5]}2", password_hash=hash_password("Pass123!"),
        role="customer", is_active=True,
    )
    db_session.add_all([biz, cust])
    db_session.commit()
    db_session.refresh(biz)
    db_session.refresh(cust)

    prod = Product(
        product_id=f"PO-{uid}", sku_code=f"SKU-{uid}", business_id=biz.id, name="Owner Widget",
        category="General", unit_price=100.0, tax_percentage=0.0, available_quantity=10,
        status="active", description="Test product",
    )
    db_session.add(prod)
    db_session.commit()
    db_session.refresh(prod)

    res = create_direct_order(
        payload=_direct_payload(prod.id, cust.id),
        db=db_session,
        user=biz,
    )
    assert res["status"] == "confirmed"

    from app.models import Order
    created = db_session.query(Order).filter(Order.id == res["order_id"]).first()
    assert created is not None
    assert created.business_id == biz.id
    assert created.customer_id == cust.id

    _cleanup(db_session, cust, biz, prod, created)


def test_chat_quotation_rejects_customer_role(db_session):
    uid = uuid.uuid4().hex[:6]
    from app.routers.chat import create_quotation_in_chat

    biz = User(
        user_id=f"cqb_{uid}", first_name="B", last_name="Q", email=f"cqb_{uid}@t.com",
        mobile_number=f"660{uid[:5]}1", password_hash=hash_password("Pass123!"),
        role="business", business_name="Quote Co", is_active=True,
    )
    cust = User(
        user_id=f"cqc_{uid}", first_name="Q", last_name="C", email=f"cqc_{uid}@t.com",
        mobile_number=f"660{uid[:5]}2", password_hash=hash_password("Pass123!"),
        role="customer", is_active=True,
    )
    db_session.add_all([biz, cust])
    db_session.commit()
    db_session.refresh(biz)
    db_session.refresh(cust)

    conv = Conversation(participant_1_id=biz.id, participant_2_id=cust.id)
    db_session.add(conv)
    db_session.commit()
    db_session.refresh(conv)

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(
            create_quotation_in_chat(
                conversation_id=conv.id,
                payload={},
                db=db_session,
                user=cust,
            )
        )
    assert exc_info.value.status_code == 403

    _cleanup(db_session, cust, biz)
    db_session.delete(conv)
    db_session.commit()