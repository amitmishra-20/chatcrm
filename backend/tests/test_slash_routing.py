import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine, SessionLocal
from app.models import User
from app.security import hash_password, create_access_token


@pytest.fixture(scope="module")
def client():
    return TestClient(app)


@pytest.fixture(scope="module")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_products_endpoint_with_and_without_trailing_slash(client, db_session):
    import uuid
    uid = uuid.uuid4().hex[:6]

    biz = User(
        user_id=f"biz_prod_{uid}",
        first_name="ProdBiz",
        last_name="Owner",
        email=f"biz_prod_{uid}@test.com",
        mobile_number=f"777{uid[:5]}1",
        password_hash=hash_password("Pass123!"),
        role="business",
        business_name="Product Seller Co",
        is_active=True,
    )
    db_session.add(biz)
    db_session.commit()
    db_session.refresh(biz)

    token = create_access_token(subject=biz.user_id, role=biz.role)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Test POST /products (without trailing slash)
    prod_payload = {
        "product_id": f"P-{uid}-1",
        "name": "Test Product No Slash",
        "description": "A great test product",
        "sku_code": f"SKU-{uid}-1",
        "category": "Electronics",
        "unit_price": 100.0,
        "tax_percentage": 18.0,
        "available_quantity": 10,
        "low_stock_threshold": 2,
    }
    res = client.post("/products", json=prod_payload, headers=headers)
    assert res.status_code == 200, f"Failed POST /products: {res.text}"
    data = res.json()
    assert data["name"] == "Test Product No Slash"

    # 2. Test POST /products/ (with trailing slash)
    prod_payload2 = {
        "product_id": f"P-{uid}-2",
        "name": "Test Product With Slash",
        "description": "Another test product",
        "sku_code": f"SKU-{uid}-2",
        "category": "Electronics",
        "unit_price": 200.0,
        "tax_percentage": 18.0,
        "available_quantity": 5,
        "low_stock_threshold": 1,
    }
    res2 = client.post("/products/", json=prod_payload2, headers=headers)
    assert res2.status_code == 200, f"Failed POST /products/: {res2.text}"
    data2 = res2.json()
    assert data2["name"] == "Test Product With Slash"

    # 3. Test GET /products (without trailing slash)
    res_get = client.get("/products", headers=headers)
    assert res_get.status_code == 200, f"Failed GET /products: {res_get.text}"
    products = res_get.json()
    assert any(p["product_id"] == f"P-{uid}-1" for p in products)

    # 4. Test GET /products/ (with trailing slash)
    res_get2 = client.get("/products/", headers=headers)
    assert res_get2.status_code == 200, f"Failed GET /products/: {res_get2.text}"
    products2 = res_get2.json()
    assert any(p["product_id"] == f"P-{uid}-2" for p in products2)
