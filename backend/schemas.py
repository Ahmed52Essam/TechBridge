from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field


class SignupRequest(BaseModel):
    name: str
    email: EmailStr
    password: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ProductResponse(BaseModel):
    id: int
    slug: str
    name: str
    category: str
    use_cases: list[str]
    cpu: str
    gpu: str
    ram_gb: int
    storage_gb: int
    monthly_price_egp: int
    description: str


class QuoteRequestItemInput(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=500)


class QuoteRequestCreate(BaseModel):
    items: list[QuoteRequestItemInput] = Field(min_length=1)
    company_name: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=40)
    notes: str | None = Field(default=None, max_length=1000)


class QuoteRequestItemResponse(BaseModel):
    product_id: int
    product_slug: str
    product_name: str
    quantity: int
    unit_price_egp: int
    line_total_egp: int


class QuoteRequestResponse(BaseModel):
    id: int
    company_name: str | None
    phone: str | None
    notes: str | None
    status: str
    estimated_monthly_egp: int
    created_at: datetime
    items: list[QuoteRequestItemResponse]
    message: str | None = None

RequestStatus = Literal[
    "pending",
    "contacted",
    "confirmed",
    "completed",
    "cancelled",
]

class QuoteRequestStatusUpdate(BaseModel):
    status: RequestStatus

class AdminQuoteRequestResponse(QuoteRequestResponse):
    user_id : int   
    user_name : str
    user_email : str

class AiBuddyMessage(BaseModel):
    role : Literal["user","assistant"]
    content : str = Field(min_length=1, max_length=1000)

class AiBuddyRequest(BaseModel):
    message : str = Field(min_length=1 , max_length=1000)
    history : list[AiBuddyMessage] = Field(default_factory=list, max_length=10)

class AiBuddyRecommendation(BaseModel):
    product_id: int
    product_slug: str
    product_name: str
    quantity: int = Field(ge=1 , le=500)
    unit_price_egp: int
    line_total_egp: int
    reason : str

class AiBuddyResponse(BaseModel):
    reply : str
    recommendations : list[AiBuddyRecommendation]
    estimated_monthly_egp : int