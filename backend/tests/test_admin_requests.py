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


def test_admin_endpoints_require_login(client):
    assert client.get("/admin/requests").status_code == 401
    assert client.patch("/admin/requests/1/status", json={"status": "confirmed"}).status_code == 401


def test_admin_endpoints_forbid_regular_user(client, db_session):
    seed_products(db_session)
    product = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    assert product is not None

    signup_and_login(client, "Regular User", "customer@example.com")
    assert client.get("/me").json()["is_admin"] is False
    created = client.post("/requests", json={"items": [{"product_id": product.id, "quantity": 1}]})
    assert created.status_code == 201
    request_id = created.json()["id"]

    assert client.get("/admin/requests").status_code == 403
    assert client.patch(
        f"/admin/requests/{request_id}/status",
        json={"status": "confirmed"},
    ).status_code == 403


def test_admin_can_list_filter_and_update_request_status(client, db_session):
    seed_products(db_session)
    product = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    assert product is not None

    # Customer submits a quote request
    signup_and_login(client, "Omar", "omar@example.com")
    created = client.post("/requests", json={"items": [{"product_id": product.id, "quantity": 2}]})
    assert created.status_code == 201
    request_id = created.json()["id"]
    client.post("/logout")

    # Admin logs in and lists all requests
    signup_and_login(client, "Admin", "ADMIN@example.com")
    assert client.get("/me").json()["is_admin"] is True
    all_requests = client.get("/admin/requests")
    assert all_requests.status_code == 200
    assert len(all_requests.json()) == 1
    assert all_requests.json()[0]["user_email"] == "omar@example.com"
    assert all_requests.json()[0]["user_name"] == "Omar"

    # Update status: pending -> confirmed
    updated = client.patch(
        f"/admin/requests/{request_id}/status",
        json={"status": "confirmed"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "confirmed"
    assert updated.json()["message"] == "Status updated to confirmed"

    # Filter by status works
    assert client.get("/admin/requests?status=pending").json() == []
    confirmed_list = client.get("/admin/requests?status=confirmed").json()
    assert len(confirmed_list) == 1
    assert confirmed_list[0]["id"] == request_id

    # Invalid status -> 422, missing request -> 404
    assert client.patch(
        f"/admin/requests/{request_id}/status",
        json={"status": "not_a_real_status"},
    ).status_code == 422
    assert client.patch(
        "/admin/requests/99999/status",
        json={"status": "confirmed"},
    ).status_code == 404
    client.post("/logout")

    # Customer sees the updated status in /requests/me
    client.post("/login", json={"email": "omar@example.com", "password": "StrongPassword123!"})
    my_requests = client.get("/requests/me").json()
    assert my_requests[0]["status"] == "confirmed"