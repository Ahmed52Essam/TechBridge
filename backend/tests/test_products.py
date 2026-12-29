from sqlalchemy import select

from models import Product
from seed import SAMPLE_PRODUCTS, seed_products


def test_list_products_empty_catalog(client):
    response = client.get("/products")
    assert response.status_code == 200
    assert response.json() == []


def test_seed_products_creates_six_items_and_is_idempotent(db_session):
    first = seed_products(db_session)
    assert first == {"created": 6, "updated": 0}

    second = seed_products(db_session)
    assert second == {"created": 0, "updated": 6}

    products = db_session.scalars(select(Product)).all()
    assert len(products) == len(SAMPLE_PRODUCTS) == 6
    assert sum(1 for p in products if p.category == "pc_bundle") == 3
    assert sum(1 for p in products if p.category == "laptop_workstation") == 3


def test_list_products_returns_active_products_with_parsed_use_cases(client, db_session):
    seed_products(db_session)
    inactive = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    assert inactive is not None
    inactive.is_active = False
    db_session.commit()

    response = client.get("/products")
    assert response.status_code == 200
    items = response.json()
    assert len(items) == 5
    assert all(item["slug"] != "pc-dev-pro" for item in items)

    cad_laptop = next(item for item in items if item["slug"] == "laptop-cad-mobile")
    assert cad_laptop["use_cases"] == ["cad", "video_editing"]
    assert cad_laptop["monthly_price_egp"] == 7500


def test_list_products_filters_by_category_and_use_case(client, db_session):
    seed_products(db_session)

    laptops = client.get("/products?category=laptop_workstation").json()
    assert [item["slug"] for item in laptops] == [
        "laptop-dev-mobility",
        "laptop-creator-pro",
        "laptop-cad-mobile",
    ]

    cad_items = client.get("/products?use_case=CAD").json()
    assert [item["slug"] for item in cad_items] == [
        "pc-cad-powerhouse",
        "laptop-cad-mobile",
    ]

    combo = client.get("/products?category=pc_bundle&use_case=video_editing").json()
    assert [item["slug"] for item in combo] == [
        "pc-design-studio",
        "pc-cad-powerhouse",
    ]


def test_get_product_by_slug_and_not_found(client, db_session):
    seed_products(db_session)

    found = client.get("/products/pc-dev-pro")
    assert found.status_code == 200
    assert found.json()["name"] == "Dev Pro PC Bundle"
    assert found.json()["monthly_price_egp"] == 2800

    missing = client.get("/products/does-not-exist")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Product not found"}

    inactive = db_session.scalar(select(Product).where(Product.slug == "pc-dev-pro"))
    assert inactive is not None
    inactive.is_active = False
    db_session.commit()

    hidden = client.get("/products/pc-dev-pro")
    assert hidden.status_code == 404
