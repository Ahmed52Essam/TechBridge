from datetime import datetime
from sqlalchemy import String , ForeignKey
from sqlalchemy.orm import DeclarativeBase , Mapped , mapped_column

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"

    id:                 Mapped[int] = mapped_column(primary_key= True)
    name:               Mapped[str] = mapped_column(String(100))
    email:              Mapped[str] = mapped_column(String(255), unique= True)
    password_hash:      Mapped[str] =mapped_column(String(255))

class LoginSession(Base):
    __tablename__ = "login_sessions"

    id:            Mapped[str] = mapped_column(String(32),primary_key= True)
    user_id:       Mapped[int] = mapped_column(ForeignKey("users.id"))
    expires_at:    Mapped[datetime]
