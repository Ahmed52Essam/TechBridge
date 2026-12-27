from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from models import LoginSession, User


def signup_user(client, name="Test User", email="test@example.com", password="StrongPassword123!"):
    return client.post(
        "/signup",
        json={"name": name, "email": email, "password": password},
    )


def login_user(client, email="test@example.com", password="StrongPassword123!"):
    return client.post(
        "/login",
        json={"email": email, "password": password},
    )


def test_home_returns_welcome_message(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"message": "Welcome to TechBridge!"}


def test_me_requires_authentication(client):
    response = client.get("/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Please log in"}


def test_signup_creates_user_with_hashed_password(client, db_session):
    response = signup_user(client, name="Ahmed", email="ahmed@example.com", password="SecretPassword!")
    assert response.status_code == 200
    assert response.json() == {"message": "Welcome, Ahmed!"}

    user = db_session.scalar(select(User).where(User.email == "ahmed@example.com"))
    assert user is not None
    assert user.name == "Ahmed"
    assert user.password_hash != "SecretPassword!"
    assert "argon2" in user.password_hash


def test_signup_rejects_duplicate_email(client):
    first = signup_user(client)
    second = signup_user(client, name="Other Name")

    assert first.status_code == 200
    assert second.status_code == 409
    assert second.json() == {"detail": "An account with this email already exists"}


def test_login_rejects_wrong_password_and_unknown_email(client):
    signup_user(client)

    wrong_pw = login_user(client, password="WrongPassword!")
    unknown = login_user(client, email="nobody@example.com")

    assert wrong_pw.status_code == 401
    assert wrong_pw.json() == {"detail": "Invalid email or password"}
    assert unknown.status_code == 401
    assert unknown.json() == {"detail": "Invalid email or password"}


def test_login_me_and_logout_flow(client, db_session):
    signup_user(client, name="Ahmed", email="ahmed@example.com")

    login_response = login_user(client, email="ahmed@example.com")
    assert login_response.status_code == 200
    assert login_response.json() == {"message": "Welcome back, Ahmed!"}
    set_cookie = login_response.headers.get("set-cookie", "").lower()
    assert "techbridge_session=" in set_cookie
    assert "httponly" in set_cookie
    assert "samesite=lax" in set_cookie

    me_response = client.get("/me")
    assert me_response.status_code == 200
    assert me_response.json()["name"] == "Ahmed"
    assert me_response.json()["email"] == "ahmed@example.com"
    assert isinstance(me_response.json()["id"], int)

    logout_response = client.post("/logout")
    assert logout_response.status_code == 200
    assert logout_response.json() == {"message": "Logged out"}

    sessions = db_session.scalars(select(LoginSession)).all()
    assert sessions == []

    after_logout = client.get("/me")
    assert after_logout.status_code == 401


def test_me_rejects_invalid_session_cookie(client):
    client.cookies.set("techbridge_session", "nonexistent-session-id")
    response = client.get("/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Please log in"}


def test_me_rejects_and_deletes_expired_session(client, db_session):
    signup_user(client, email="expired@example.com")
    user = db_session.scalar(select(User).where(User.email == "expired@example.com"))
    assert user is not None

    expired_id = "expired-test-session-id"
    db_session.add(
        LoginSession(
            id=expired_id,
            user_id=user.id,
            expires_at=datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=1),
        )
    )
    db_session.commit()

    client.cookies.set("techbridge_session", expired_id)
    response = client.get("/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Please log in"}

    db_session.expire_all()
    assert db_session.get(LoginSession, expired_id) is None
