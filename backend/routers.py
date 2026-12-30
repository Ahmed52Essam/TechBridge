from datetime import datetime, timedelta, timezone
import logging
from secrets import token_urlsafe
from typing import Annotated
from fastapi import APIRouter , Depends , HTTPException , Response , Cookie
from sqlalchemy.orm import Session
from models import User , LoginSession , Product , QuoteRequest , QuoteRequestItem
from database import get_session
from schemas import (
    SignupRequest ,
    LoginRequest ,
    ProductResponse ,
    QuoteRequestCreate ,
    QuoteRequestItemResponse ,
    QuoteRequestResponse ,
    AdminQuoteRequestResponse,
    QuoteRequestStatusUpdate,
    AiBuddyRequest,
    AiBuddyResponse
)
from security import hash_password ,verify_password
from sqlalchemy.exc import IntegrityError
from sqlalchemy import select
from config import settings
from ai_buddy import recommend_hardware

router = APIRouter()
logger = logging.getLogger(__name__)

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

def require_admin(user: Annotated[User, Depends(get_current_user)]) -> User :
    if user.email.lower() not in settings.admin_email_set:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user         

@router.get("/me")
def read_me(user: Annotated[User, Depends(get_current_user)]):
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "is_admin": user.email.lower() in settings.admin_email_set,
    }


def _to_product_response(product: Product) -> ProductResponse:
    return ProductResponse(
        id=product.id,
        slug=product.slug,
        name=product.name,
        category=product.category,
        use_cases=[tag.strip() for tag in product.use_cases.split(",") if tag.strip()],
        cpu=product.cpu,
        gpu=product.gpu,
        ram_gb=product.ram_gb,
        storage_gb=product.storage_gb,
        monthly_price_egp=product.monthly_price_egp,
        description=product.description,
    )


@router.get("/products", response_model=list[ProductResponse])
def list_products(
    session: Annotated[Session, Depends(get_session)],
    category: str | None = None,
    use_case: str | None = None,
):
    stmt = select(Product).where(Product.is_active.is_(True)).order_by(Product.id)
    if category is not None:
        normalized_category = category.strip().lower()
        if normalized_category:
            stmt = stmt.where(Product.category == normalized_category)

    products = session.scalars(stmt).all()

    if use_case is not None:
        normalized_use_case = use_case.strip().lower()
        if normalized_use_case:
            products = [
                product
                for product in products
                if normalized_use_case in [tag.strip().lower() for tag in product.use_cases.split(",")]
            ]

    return [_to_product_response(product) for product in products]


@router.get("/products/{slug}", response_model=ProductResponse)
def get_product(slug: str, session: Annotated[Session, Depends(get_session)]):
    product = session.scalar(
        select(Product).where(Product.slug == slug, Product.is_active.is_(True))
    )
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return _to_product_response(product)


def _clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


def _build_request_response(
    quote_request: QuoteRequest,
    items: list[QuoteRequestItem],
    products_by_id: dict[int, Product],
    message: str | None = None,
) -> QuoteRequestResponse:
    response_items = []
    for item in items:
        product = products_by_id[item.product_id]
        response_items.append(
            QuoteRequestItemResponse(
                product_id=item.product_id,
                product_slug=product.slug,
                product_name=product.name,
                quantity=item.quantity,
                unit_price_egp=item.unit_price_egp,
                line_total_egp=item.unit_price_egp * item.quantity,
            )
        )
    return QuoteRequestResponse(
        id=quote_request.id,
        company_name=quote_request.company_name,
        phone=quote_request.phone,
        notes=quote_request.notes,
        status=quote_request.status,
        estimated_monthly_egp=quote_request.estimated_monthly_egp,
        created_at=quote_request.created_at,
        items=response_items,
        message=message,
    )


@router.post("/requests", response_model=QuoteRequestResponse, status_code=201)
def create_quote_request(
    data: QuoteRequestCreate,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[Session, Depends(get_session)],
):
    quantities_by_product_id: dict[int, int] = {}
    for entry in data.items:
        total_qty = quantities_by_product_id.get(entry.product_id, 0) + entry.quantity
        if total_qty > 500:
            raise HTTPException(
                status_code=422,
                detail="Quantity per product cannot exceed 500",
            )
        quantities_by_product_id[entry.product_id] = total_qty

    product_ids = list(quantities_by_product_id.keys())
    products = session.scalars(
        select(Product).where(Product.id.in_(product_ids), Product.is_active.is_(True))
    ).all()
    products_by_id = {product.id: product for product in products}

    if len(products_by_id) != len(product_ids):
        raise HTTPException(
            status_code=404,
            detail="One or more products were not found",
        )

    estimated_monthly_egp = sum(
        products_by_id[product_id].monthly_price_egp * quantity
        for product_id, quantity in quantities_by_product_id.items()
    )

    quote_request = QuoteRequest(
        user_id=user.id,
        company_name=_clean_optional(data.company_name),
        phone=_clean_optional(data.phone),
        notes=_clean_optional(data.notes),
        status="pending",
        estimated_monthly_egp=estimated_monthly_egp,
    )
    session.add(quote_request)
    session.flush()

    created_items: list[QuoteRequestItem] = []
    for product_id, quantity in quantities_by_product_id.items():
        item = QuoteRequestItem(
            request_id=quote_request.id,
            product_id=product_id,
            quantity=quantity,
            unit_price_egp=products_by_id[product_id].monthly_price_egp,
        )
        session.add(item)
        created_items.append(item)

    session.commit()
    session.refresh(quote_request)

    return _build_request_response(
        quote_request,
        created_items,
        products_by_id,
        message="Request received! Our sales team will contact you to confirm your order.",
    )


@router.get("/requests/me", response_model=list[QuoteRequestResponse])
def list_my_quote_requests(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[Session, Depends(get_session)],
):
    requests = session.scalars(
        select(QuoteRequest)
        .where(QuoteRequest.user_id == user.id)
        .order_by(QuoteRequest.id.desc())
    ).all()
    if not requests:
        return []

    request_ids = [req.id for req in requests]
    items = session.scalars(
        select(QuoteRequestItem)
        .where(QuoteRequestItem.request_id.in_(request_ids))
        .order_by(QuoteRequestItem.id)
    ).all()

    items_by_request_id: dict[int, list[QuoteRequestItem]] = {}
    product_ids: set[int] = set()
    for item in items:
        items_by_request_id.setdefault(item.request_id, []).append(item)
        product_ids.add(item.product_id)

    products = session.scalars(
        select(Product).where(Product.id.in_(product_ids))
    ).all()
    products_by_id = {product.id: product for product in products}

    return [
        _build_request_response(req, items_by_request_id.get(req.id, []), products_by_id)
        for req in requests
    ]

@router.get("/admin/requests", response_model=list[AdminQuoteRequestResponse])
def list_all_quote_requests(
        admin : Annotated[User, Depends(require_admin)],
        session : Annotated[Session , Depends(get_session)],
        status : str | None = None,
):
    stmt = select(QuoteRequest).order_by(QuoteRequest.id.desc())
    if status is not None:
        normalized_status = status.strip().lower()
        if normalized_status:
            stmt=stmt.where(QuoteRequest.status == normalized_status)

    requests = session.scalars(stmt).all()
    if not requests:
        return []

    # Fetch all items in one query and group them by request_ids
    request_ids = [req.id for req in requests]
    items = session.scalars(
        select(QuoteRequestItem)
        .where(QuoteRequestItem.request_id.in_(request_ids))
        .order_by(QuoteRequestItem.id)
    ).all()

    items_by_request_id: dict[int, list[QuoteRequestItem]] = {}
    product_ids: set[int] = set()
    for item in items:
        items_by_request_id.setdefault(item.request_id, []).append(item)
        product_ids.add(item.product_id)

    # Fetch all needed products and users into lookup dicts
    products = session.scalars(
    select(Product).where(Product.id.in_(product_ids))
    ).all()
    products_by_id = {product.id: product for product in products}

    user_ids = {req.user_id for req in requests}
    users = session.scalars(
        select(User).where(User.id.in_(user_ids))
    ).all()
    users_by_id = {owner.id: owner for owner in users}

    # Combine everything into AdminQuoteRequestResponse objects
    results: list[AdminQuoteRequestResponse] = []    
    for req in requests:
        base = _build_request_response(
            req,
            items_by_request_id.get(req.id, []),
            products_by_id,
        )
        owner = users_by_id[req.user_id]
        results.append(
            AdminQuoteRequestResponse(
                **base.model_dump(),
                user_id=owner.id,
                user_name=owner.name,
                user_email=owner.email,
            )
        )
    return results

@router.patch("/admin/requests/{request_id}/status", response_model=AdminQuoteRequestResponse)
def update_quote_request_status(
        request_id : int,
        data: QuoteRequestStatusUpdate,
        admin: Annotated[User, Depends(require_admin)],
        session: Annotated[Session, Depends(get_session)],
):
    quote_request = session.get(QuoteRequest,request_id)
    if quote_request is None:
        raise HTTPException(status_code=404, detail="Quote request not found")

    # Update the status and save to the DB
    quote_request.status = data.status
    session.commit()
    session.refresh(quote_request)

    # Load items, products, and the request owner
    items = session.scalars(
        select(QuoteRequestItem)
        .where(QuoteRequestItem.request_id == quote_request.id)
        .order_by(QuoteRequestItem.id)
    ).all()
    product_ids = {item.product_id for item in items}
    products = (
        session.scalars(select(Product).where(Product.id.in_(product_ids))).all()
        if product_ids
        else []
    )
    products_by_id = {product.id: product for product in products}
    owner = session.get(User, quote_request.user_id)

    # Build and return the updated response
    base = _build_request_response(
        quote_request,
        items,
        products_by_id,
        message=f"Status updated to {quote_request.status}",
    )
    return AdminQuoteRequestResponse(
        **base.model_dump(),
        user_id=owner.id,
        user_name=owner.name,
        user_email=owner.email,
    )

@router.post("/ai-buddy/recommend",response_model=AiBuddyResponse)
def ai_buddy_recommend(data: AiBuddyRequest,
                       session: Annotated[Session, Depends(get_session)]
    ):
    products= session.scalars(
        select(Product).where(Product.is_active.is_(True)).order_by(Product.id)
    ).all()
    if not products:
        raise HTTPException(
            status_code=503,
            detail="Hardware catalog is currently empty.",
        )

    if not settings.gemini_api_key:
        raise HTTPException(
            status_code=503,
            detail="TechBridge AI Buddy is not configured yet.",
        )

    try:
        return recommend_hardware(data.message, data.history, products)
    except Exception:
        logger.exception("TechBridge AI Buddy request failed")
        raise HTTPException(
            status_code=502,
            detail="TechBridge AI Buddy is temporarily unavailable. Please try again.",
        )