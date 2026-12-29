from datetime import datetime, timezone
from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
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


class Product(Base):
    __tablename__ = "products"

    id:                Mapped[int] = mapped_column(primary_key=True)
    slug:              Mapped[str] = mapped_column(String(80), unique=True)
    name:              Mapped[str] = mapped_column(String(120))
    category:          Mapped[str] = mapped_column(String(40))   # "pc_bundle" | "laptop_workstation"
    use_cases:         Mapped[str] = mapped_column(String(200))  # comma-separated e.g. "cad,video_editing"
    cpu:               Mapped[str] = mapped_column(String(100))
    gpu:               Mapped[str] = mapped_column(String(100))
    ram_gb:            Mapped[int] = mapped_column(Integer)
    storage_gb:        Mapped[int] = mapped_column(Integer)
    monthly_price_egp: Mapped[int] = mapped_column(Integer)
    description:       Mapped[str] = mapped_column(Text)
    is_active:         Mapped[bool] = mapped_column(Boolean, default=True)


class QuoteRequest(Base):
    __tablename__ = "quote_requests"

    id:                    Mapped[int] = mapped_column(primary_key=True)
    user_id:               Mapped[int] = mapped_column(ForeignKey("users.id"))
    company_name:          Mapped[str | None] = mapped_column(String(120), default=None)
    phone:                 Mapped[str | None] = mapped_column(String(40), default=None)
    notes:                 Mapped[str | None] = mapped_column(Text, default=None)
    status:                Mapped[str] = mapped_column(String(30), default="pending")
    estimated_monthly_egp: Mapped[int] = mapped_column(Integer)
    created_at:            Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None)
    )


class QuoteRequestItem(Base):
    __tablename__ = "quote_request_items"

    id:             Mapped[int] = mapped_column(primary_key=True)
    request_id:     Mapped[int] = mapped_column(ForeignKey("quote_requests.id"))
    product_id:     Mapped[int] = mapped_column(ForeignKey("products.id"))
    quantity:       Mapped[int] = mapped_column(Integer)
    unit_price_egp: Mapped[int] = mapped_column(Integer)
