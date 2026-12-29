from pydantic import BaseModel, EmailStr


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