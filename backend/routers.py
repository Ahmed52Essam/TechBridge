from datetime import datetime, timedelta, timezone
from secrets import token_urlsafe
from typing import Annotated
from fastapi import APIRouter , Depends , HTTPException , Response , Cookie
from sqlalchemy.orm import Session
from models import User , LoginSession
from database import get_session
from schemas import SignupRequest , LoginRequest
from security import hash_password ,verify_password
from sqlalchemy.exc import IntegrityError
from sqlalchemy import select
from config import settings

router = APIRouter()

@router.post("/signup")
def signup(data: SignupRequest, session: Annotated[Session, Depends(get_session)]):
    user = User(
        name=data.name,
        email=data.email,
        password_hash= hash_password(data.password)
    )
    session.add(user)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists",
        )
    return {"message": f"Welcome, {user.name}!"}

@router.post("/login")
def login(data:LoginRequest,
        response: Response,
        session: Annotated[Session, Depends(get_session)]
        ):
    user= session.scalar(
        select(User).where(User.email == data.email)
        )
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )
    session_id= token_urlsafe(24)
    login_session= LoginSession(
        id = session_id,
        user_id = user.id,
        expires_at =datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=7)
    )
    session.add(login_session)
    session.commit()
    
    response.set_cookie(
        key="techbridge_session",
        value=session_id,
        httponly=True,
        samesite=settings.cookie_samesite,
        max_age=7 * 24 * 60 * 60,
        secure=settings.cookie_secure
    )
    return {"message": f"Welcome back, {user.name}!"}

@router.post("/logout")
def logout(
    response: Response,
    session: Annotated[Session, Depends(get_session)],
    session_id: Annotated[str | None, Cookie(alias="techbridge_session")] = None,
    ):

    if session_id is not None:
        login_session = session.get(LoginSession,session_id)
        if login_session is not None:
            session.delete(login_session)
            session.commit()

    response.delete_cookie(
        key="techbridge_session",
        httponly=True,
        samesite=settings.cookie_samesite,
        secure=settings.cookie_secure,
        )

    return {"message": "Logged out"}

def get_current_user(
    session: Annotated[Session, Depends(get_session)],
    session_id: Annotated[str | None, Cookie(alias="techbridge_session")] = None,
) -> User:
    
    if session_id is None:
        raise HTTPException(status_code=401, detail="Please log in")

    login_session = session.get(LoginSession, session_id)
    if login_session is None:
        raise HTTPException(status_code=401, detail="Please log in")

    if login_session.expires_at <= datetime.now(timezone.utc).replace(tzinfo=None):
        session.delete(login_session)
        session.commit()
        raise HTTPException(status_code=401, detail="Please log in")

    user = session.get(User,login_session.user_id)
    if user is None:
        raise HTTPException(status_code=401, detail="Please log in")

    return user

@router.get("/me")
def read_me(user: Annotated[User, Depends(get_current_user)]):
    return {"id":user.id,
            "name":user.name,
            "email":user.email
    }
