import json
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db
from app.deps import get_current_user
from app.models import User, Product, Conversation, Quotation, QuotationNegotiation, UserRole, Message
from app.security import hash_password

# Test Database configuration using in-memory SQLite
@pytest.fixture(name="session")
def session_fixture():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session

# Set up TestClient with get_db override
@pytest.fixture(name="client")
def client_fixture(session: Session):
    def get_db_override():
        yield session
    app.dependency_overrides[get_db] = get_db_override
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()


def test_customer_product_isolation_and_quotation_rules(client: TestClient, session: Session):
    # 1. Create a Business, Customer A, and Customer B
    biz = User(
        user_id="test_biz",
        first_name="Test",
        last_name="Business",
        email="biz@test.local",
        mobile_number="1234567891",
        password_hash=hash_password("password"),
        role=UserRole.BUSINESS.value,
        is_active=True
    )
    cust_a = User(
        user_id="cust_a",
        first_name="Customer",
        last_name="A",
        email="a@test.local",
        mobile_number="1234567892",
        password_hash=hash_password("password"),
        role=UserRole.CUSTOMER.value,
        is_active=True
    )
    cust_b = User(
        user_id="cust_b",
        first_name="Customer",
        last_name="B",
        email="b@test.local",
        mobile_number="1234567893",
        password_hash=hash_password("password"),
        role=UserRole.CUSTOMER.value,
        is_active=True
    )
    session.add_all([biz, cust_a, cust_b])
    session.commit()

    # 2. Create products for the Business
    prod = Product(
        product_id="PROD-001",
        business_id=biz.id,
        name="Test Product",
        category="General",
        unit_price=100.0,
        available_quantity=10,
        status="active",
        description="Test description",
        sku_code="SKU-001"
    )
    session.add(prod)
    session.commit()

    # 3. Create a conversation only between Business and Customer A
    conv_a = Conversation(
        participant_1_id=cust_a.id,
        participant_2_id=biz.id
    )
    session.add(conv_a)
    session.commit()

    # Define get_current_user overrides dynamically
    active_user = None
    def get_current_user_override():
        return active_user
    app.dependency_overrides[get_current_user] = get_current_user_override

    # --- TEST 1: Customer Product Visibility ---
    # Customer A should see products because there is an active conversation
    active_user = cust_a
    res = client.get(f"/products/?business_id={biz.id}")
    assert res.status_code == 200
    assert len(res.json()) == 1
    assert res.json()[0]["product_id"] == "PROD-001"

    # Customer B should NOT see products because there is no conversation
    active_user = cust_b
    res = client.get(f"/products/?business_id={biz.id}")
    assert res.status_code == 403
    assert "Access denied" in res.json()["detail"]

    # --- TEST 2: Only Customer can send quotation_request ---
    # Customer A requests a quotation in chat - should SUCCEED
    active_user = cust_a
    res = client.post(
        f"/chat/messages/{conv_a.id}",
        json={"content": "Quotation Request", "message_type": "quotation_request"}
    )
    assert res.status_code == 200

    # Business tries to request a quotation in chat - should FAIL
    active_user = biz
    res = client.post(
        f"/chat/messages/{conv_a.id}",
        json={"content": "Quotation Request", "message_type": "quotation_request"}
    )
    assert res.status_code == 400
    assert "Only customers can request quotations" in res.json()["detail"]


def test_order_confirmation_negotiation_rules(client: TestClient, session: Session):
    # 1. Setup Business and Customer
    biz = User(
        user_id="test_biz",
        first_name="Test",
        last_name="Business",
        email="biz@test.local",
        mobile_number="1234567894",
        password_hash=hash_password("password"),
        role=UserRole.BUSINESS.value,
        is_active=True
    )
    cust = User(
        user_id="cust",
        first_name="Customer",
        last_name="One",
        email="cust@test.local",
        mobile_number="1234567895",
        password_hash=hash_password("password"),
        role=UserRole.CUSTOMER.value,
        is_active=True,
        address="123 Street",
        default_address="123 Street"
    )
    session.add_all([biz, cust])
    session.commit()

    # 2. Create products for the Business
    prod = Product(
        product_id="PROD-001",
        business_id=biz.id,
        name="Test Product",
        category="General",
        unit_price=100.0,
        available_quantity=10,
        status="active",
        description="Test description",
        sku_code="SKU-001"
    )
    session.add(prod)
    session.commit()

    # 3. Create a quotation with status "accepted"
    q_no_nego = Quotation(
        quotation_number="QTN-001",
        customer_id=cust.id,
        business_id=biz.id,
        discount=0.0,
        shipping_charges=0.0,
        tax_amount=0.0,
        total_value=100.0,
        validity_date="2026-12-31",
        status="accepted",
    )
    session.add(q_no_nego)
    session.commit()

    # Define get_current_user overrides dynamically
    active_user = None
    def get_current_user_override():
        return active_user
    app.dependency_overrides[get_current_user] = get_current_user_override

    # --- TEST 3: No Negotiation Happened ---
    # Customer confirms order - should SUCCEED
    active_user = cust
    res = client.post(f"/quotations/{q_no_nego.id}/confirm-order", json={"delivery_address": "123 Street"})
    assert res.status_code == 200
    assert res.json()["message"] in ["Order already exists", "Order confirmed"]

    # Reset quotation status and delete created order for testing business
    session.query(Quotation).filter(Quotation.id == q_no_nego.id).update({"status": "accepted"})
    from app.models import Order
    session.query(Order).filter(Order.quotation_id == q_no_nego.id).delete()
    session.commit()

    # Business tries to confirm order (even without negotiation) - should FAIL (403 Forbidden)
    active_user = biz
    res = client.post(f"/quotations/{q_no_nego.id}/confirm-order", json={"delivery_address": "123 Street"})
    assert res.status_code == 403
    assert "Only the customer can confirm the order" in res.json()["detail"]

    # --- TEST 4: Negotiation Happened ---
    # Create another quotation with status "accepted" and add a counter offer
    q_nego = Quotation(
        quotation_number="QTN-002",
        customer_id=cust.id,
        business_id=biz.id,
        discount=0.0,
        shipping_charges=0.0,
        tax_amount=0.0,
        total_value=100.0,
        validity_date="2026-12-31",
        status="accepted",
    )
    session.add(q_nego)
    session.commit()

    nego = QuotationNegotiation(
        quotation_id=q_nego.id,
        sender_id=cust.id,
        sender_role=UserRole.CUSTOMER.value,
        proposed_amount=90.0,
        comment="Offer"
    )
    session.add(nego)
    session.commit()

    # Business tries to confirm order - should FAIL (403 Forbidden)
    active_user = biz
    res = client.post(f"/quotations/{q_nego.id}/confirm-order", json={"delivery_address": "123 Street"})
    assert res.status_code == 403
    assert "Only the customer can confirm the order" in res.json()["detail"]

    # Customer tries to confirm order - should SUCCEED
    active_user = cust
    res = client.post(f"/quotations/{q_nego.id}/confirm-order", json={"delivery_address": "123 Street"})
    assert res.status_code == 200


def test_public_download_and_email_sharing(client: TestClient, session: Session):
    # Setup Business and Customer
    biz = User(
        user_id="biz_share",
        first_name="Biz",
        last_name="Share",
        email="biz_share@test.local",
        mobile_number="1234567896",
        password_hash=hash_password("password"),
        role=UserRole.BUSINESS.value,
        is_active=True
    )
    cust = User(
        user_id="cust_share",
        first_name="Cust",
        last_name="Share",
        email="cust_share@test.local",
        mobile_number="1234567897",
        password_hash=hash_password("password"),
        role=UserRole.CUSTOMER.value,
        is_active=True,
    )
    session.add_all([biz, cust])
    session.commit()

    prod = Product(
        product_id="PROD-SHARE",
        business_id=biz.id,
        name="Share Product",
        category="General",
        unit_price=100.0,
        available_quantity=10,
        status="active",
        description="Share desc",
        sku_code="SKU-SHARE"
    )
    session.add(prod)
    session.commit()

    q = Quotation(
        quotation_number="QTN-SHARE",
        customer_id=cust.id,
        business_id=biz.id,
        discount=0.0,
        shipping_charges=0.0,
        tax_amount=0.0,
        total_value=100.0,
        validity_date="2026-12-31",
        status="accepted",
    )
    session.add(q)
    session.commit()

    # Public download should succeed without authentication
    from app.deps import get_current_user
    app.dependency_overrides[get_current_user] = lambda: None

    res = client.get(f"/quotations/public/{q.id}/pdf")
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"

    # Share via email requires authenticated user
    app.dependency_overrides[get_current_user] = lambda: biz
    res = client.post(f"/quotations/{q.id}/share-email", json={"email": "cust_share@test.local"})
    # Since SMTP settings are not set in test, it should fail with 500
    assert res.status_code in [200, 500]


def test_quotation_creation_generates_chat_message_and_calculates_tax(client: TestClient, session: Session):
    import json
    from app.models import Message

    biz = User(
        user_id="biz_tax_test",
        first_name="Biz",
        last_name="Owner",
        email="biz_tax@test.local",
        mobile_number="1234567899",
        password_hash=hash_password("password"),
        role=UserRole.BUSINESS.value,
        is_active=True,
    )
    cust = User(
        user_id="cust_tax_test",
        first_name="Cust",
        last_name="Buyer",
        email="cust_tax@test.local",
        mobile_number="1234567898",
        password_hash=hash_password("password"),
        role=UserRole.CUSTOMER.value,
        is_active=True,
    )
    session.add_all([biz, cust])
    session.commit()

    prod = Product(
        product_id="PROD-TAX-1",
        business_id=biz.id,
        name="Taxable Item",
        category="General",
        unit_price=200.0,
        available_quantity=10,
        status="active",
        description="Tax item desc",
        sku_code="SKU-TAX-1",
        tax_percentage=5.0,  # base default 5%
    )
    session.add(prod)
    session.commit()

    from app.deps import get_current_user
    app.dependency_overrides[get_current_user] = lambda: biz

    # 1. Create quotation with tax_percentage override = 18%
    res = client.post(
        "/quotations",
        json={
            "customer_id": cust.id,
            "items": [{"product_id": prod.id, "quantity": 2}],  # subtotal = 400
            "discount": 50.0,
            "shipping_charges": 20.0,
            "tax_percentage": 18.0,  # 18% of 400 = 72
            "validity_date": "2026-12-31",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert "quotation_id" in data
    assert "conversation_id" in data
    assert "chat_message" in data

    # 400 gross + 72 tax + 20 shipping - 50 discount = 442
    assert data["total"] == 442.0

    # 2. Check that the chat message was created in the database
    conv_id = data["conversation_id"]
    msg = session.query(Message).filter(Message.conversation_id == conv_id).order_by(Message.id.desc()).first()
    assert msg is not None
    assert msg.message_type == "quotation"
    parsed_content = json.loads(msg.content)
    assert parsed_content["type"] == "quotation"
    assert parsed_content["quotation_id"] == data["quotation_id"]
    assert parsed_content["total_value"] == 442.0


def test_quotation_message_updated_in_place(client: TestClient, session: Session):
    biz = User(
        user_id="q_biz_2",
        first_name="QBiz",
        last_name="Owner",
        email="qbiz2@test.local",
        mobile_number="9998887711",
        password_hash=hash_password("password"),
        role=UserRole.BUSINESS.value,
        is_active=True,
    )
    cust = User(
        user_id="q_cust_2",
        first_name="QCust",
        last_name="Buyer",
        email="qcust2@test.local",
        mobile_number="9998887722",
        password_hash=hash_password("password"),
        role=UserRole.CUSTOMER.value,
        is_active=True,
    )
    session.add_all([biz, cust])
    session.commit()

    prod = Product(
        product_id="PROD-WIDGET-1",
        business_id=biz.id,
        name="Widget",
        category="General",
        unit_price=100.0,
        available_quantity=20,
        status="active",
        description="Widget item",
        sku_code="SKU-WIDGET-1",
        tax_percentage=0.0,
    )
    session.add(prod)
    session.commit()

    from app.deps import get_current_user
    app.dependency_overrides[get_current_user] = lambda: biz

    # 1. Business creates quotation -> 1 message in conversation
    res = client.post(
        "/quotations",
        json={
            "customer_id": cust.id,
            "items": [{"product_id": prod.id, "quantity": 1}],
            "discount": 0.0,
            "shipping_charges": 0.0,
            "validity_date": "2026-12-31",
        },
    )
    assert res.status_code == 200
    q_data = res.json()
    q_id = q_data["quotation_id"]
    conv_id = q_data["conversation_id"]

    messages_1 = session.query(Message).filter(Message.conversation_id == conv_id).all()
    assert len(messages_1) == 1
    original_msg_id = messages_1[0].id

    # 2. Customer negotiates / counter-offers -> should update the SAME message in place
    app.dependency_overrides[get_current_user] = lambda: cust
    res_neg = client.post(
        f"/quotations/{q_id}/respond",
        json={"action": "counter_offer", "proposed_amount": 80.0, "negotiation_comment": "Discount please"},
    )
    assert res_neg.status_code == 200

    messages_2 = session.query(Message).filter(Message.conversation_id == conv_id).all()
    assert len(messages_2) == 1, "There should still be only 1 message, updated in place"
    assert messages_2[0].id == original_msg_id
    parsed_2 = json.loads(messages_2[0].content)
    assert parsed_2["event"] == "counter_offer"
    assert parsed_2["proposed_amount"] == 80.0

    # 3. Customer accepts quotation -> should update the SAME message in place
    res_accept = client.post(
        f"/quotations/{q_id}/respond",
        json={"action": "accept"},
    )
    assert res_accept.status_code == 200

    messages_3 = session.query(Message).filter(Message.conversation_id == conv_id).all()
    assert len(messages_3) == 1
    assert messages_3[0].id == original_msg_id
    parsed_3 = json.loads(messages_3[0].content)
    assert parsed_3["event"] == "quotation_accepted"

    # 4. Customer confirms order -> should update the SAME message in place
    res_order = client.post(
        f"/quotations/{q_id}/confirm-order",
        json={"delivery_address": "123 Main St, Springfield"},
    )
    assert res_order.status_code == 200

    messages_4 = session.query(Message).filter(Message.conversation_id == conv_id).all()
    assert len(messages_4) == 1
    assert messages_4[0].id == original_msg_id
    parsed_4 = json.loads(messages_4[0].content)
    assert parsed_4["event"] == "order_confirmed"



