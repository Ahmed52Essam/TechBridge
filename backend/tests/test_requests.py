from sqlalchemy import select

from models import Product
from seed import seed_products


def signup_and_login(client, name: str, email: str, password: str = "StrongPassword123!"):
    signup = client.post(
        "/signup",
        json={"name": name, "email": email, "password": password},
    )
    assert signup.status_code == 200
    login = client.post(
        "/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200


def test_requests_require_authentication(client, db_session):
    seed_products(db_session)
    product = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    assert product is not None

    create_resp = client.post("/requests", json={"items": [{"product_id": product.id, "quantity": 1}]})
    assert create_resp.status_code == 401

    list_resp = client.get("/requests/me")
    assert list_resp.status_code == 401


def test_create_request_validation_errors(client, db_session):
    seed_products(db_session)
    product = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    assert product is not None

    signup_and_login(client, "Ahmed", "ahmed@example.com")

    empty = client.post("/requests", json={"items": []})
    assert empty.status_code == 422

    zero_qty = client.post("/requests", json={"items": [{"product_id": product.id, "quantity": 0}]})
    assert zero_qty.status_code == 422

    negative_qty = client.post("/requests", json={"items": [{"product_id": product.id, "quantity": -2}]})
    assert negative_qty.status_code == 422

    combined_too_large = client.post(
        "/requests",
        json={
            "items": [
                {"product_id": product.id, "quantity": 300},
                {"product_id": product.id, "quantity": 250},
            ]
        },
    )
    assert combined_too_large.status_code == 422

    missing_product = client.post("/requests", json={"items": [{"product_id": 99999, "quantity": 1}]})
    assert missing_product.status_code == 404

    product.is_active = False
    db_session.commit()
    inactive_product = client.post("/requests", json={"items": [{"product_id": product.id, "quantity": 1}]})
    assert inactive_product.status_code == 404


def test_create_request_recalculates_price_and_merges_duplicates(client, db_session):
    seed_products(db_session)
    pc = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    laptop = db_session.scalar(select(Product).where(Product.slug == "laptop-cad-mobile"))
    assert pc is not None and laptop is not None

    signup_and_login(client, "Ahmed", "ahmed@example.com")

    response = client.post(
        "/requests",
        json={
            "company_name": "  Acme Egypt  ",
            "phone": "  +201000000000 ",
            "notes": "   ",
            "estimated_monthly_egp": 1,  # tampered value must be ignored
            "items": [
                {"product_id": pc.id, "quantity": 2, "unit_price_egp": 1},
                {"product_id": pc.id, "quantity": 1},
                {"product_id": laptop.id, "quantity": 2},
            ],
        },
    )
    assert response.status_code == 201
    data = response.json()

    expected_total = (pc.monthly_price_egp * 3) + (laptop.monthly_price_egp * 2)
    assert data["status"] == "pending"
    assert data["company_name"] == "Acme Egypt"
    assert data["phone"] == "+201000000000"
    assert data["notes"] is None
    assert data["estimated_monthly_egp"] == expected_total
    assert "sales team" in data["message"].lower()
    assert len(data["items"]) == 2
    assert data["items"][0]["product_slug"] == "pc-dev-pro"
    assert data["items"][0]["quantity"] == 3
    assert data["items"][0]["unit_price_egp"] == 2800
    assert data["items"][0]["line_total_egp"] == 8400
    assert data["items"][1]["product_slug"] == "laptop-cad-mobile"
    assert data["items"][1]["quantity"] == 2
    assert data["items"][1]["line_total_egp"] == 15000


def test_price_snapshot_is_preserved_after_product_price_change(client, db_session):
    seed_products(db_session)
    pc = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    assert pc is not None

    signup_and_login(client, "Ahmed", "ahmed@example.com")

    created = client.post("/requests", json={"items": [{"product_id": pc.id, "quantity": 2}]})
    assert created.status_code == 201
    assert created.json()["estimated_monthly_egp"] == 5600

    pc.monthly_price_egp = 4000
    db_session.commit()

    listed = client.get("/requests/me")
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    assert listed.json()[0]["estimated_monthly_egp"] == 5600
    assert listed.json()[0]["items"][0]["unit_price_egp"] == 2800


def test_list_my_requests_is_isolated_per_user(client, db_session):
    seed_products(db_session)
    pc = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    laptop = db_session.scalar(select(Product).where(Product.slug == "laptop-creator-pro"))
    assert pc is not None and laptop is not None

    signup_and_login(client, "User A", "usera@example.com")
    req_a = client.post("/requests", json={"items": [{"product_id": pc.id, "quantity": 1}]})
    assert req_a.status_code == 201
    client.post("/logout")

    signup_and_login(client, "User B", "userb@example.com")
    assert client.get("/requests/me").json() == []

    req_b = client.post("/requests", json={"items": [{"product_id": laptop.id, "quantity": 2}]})
    assert req_b.status_code == 201

    user_b_requests = client.get("/requests/me").json()
    assert len(user_b_requests) == 1
    assert user_b_requests[0]["id"] == req_b.json()["id"]
    assert user_b_requests[0]["estimated_monthly_egp"] == laptop.monthly_price_egp * 2
