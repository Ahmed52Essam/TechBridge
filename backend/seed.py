from sqlalchemy import select
from sqlalchemy.orm import Session

from database import engine
from models import Base, Product

SAMPLE_PRODUCTS = [
    {
        "slug": "pc-dev-pro",
        "name": "Dev Pro PC Bundle",
        "category": "pc_bundle",
        "use_cases": "programming",
        "cpu": "Intel Core i5-14400",
        "gpu": "Integrated Graphics",
        "ram_gb": 32,
        "storage_gb": 1000,
        "monthly_price_egp": 2800,
        "description": "Balanced desktop bundle built for software development, Docker containers, and everyday multitasking.",
        "is_active": True,
    },
    {
        "slug": "pc-design-studio",
        "name": "Design Studio PC Bundle",
        "category": "pc_bundle",
        "use_cases": "graphic_design,video_editing",
        "cpu": "Intel Core i7-14700",
        "gpu": "NVIDIA RTX 4060",
        "ram_gb": 32,
        "storage_gb": 1000,
        "monthly_price_egp": 4500,
        "description": "Dedicated GPU desktop bundle tailored for Adobe Creative Cloud, UI design, and 1080p/4K video editing.",
        "is_active": True,
    },
    {
        "slug": "pc-cad-powerhouse",
        "name": "CAD Powerhouse PC Bundle",
        "category": "pc_bundle",
        "use_cases": "cad,video_editing",
        "cpu": "Intel Core i9-14900K",
        "gpu": "NVIDIA RTX 4070 Ti",
        "ram_gb": 64,
        "storage_gb": 2000,
        "monthly_price_egp": 6800,
        "description": "High-performance desktop bundle for heavy 3D CAD assemblies, rendering, and demanding video production.",
        "is_active": True,
    },
    {
        "slug": "laptop-dev-mobility",
        "name": "Dev Mobility Laptop",
        "category": "laptop_workstation",
        "use_cases": "programming",
        "cpu": "Intel Core Ultra 7",
        "gpu": "Integrated Graphics",
        "ram_gb": 32,
        "storage_gb": 1000,
        "monthly_price_egp": 3400,
        "description": "Portable workstation laptop designed for engineers working across office, client sites, and remote setups.",
        "is_active": True,
    },
    {
        "slug": "laptop-creator-pro",
        "name": "Creator Pro Laptop",
        "category": "laptop_workstation",
        "use_cases": "graphic_design,video_editing",
        "cpu": "Intel Core Ultra 7",
        "gpu": "NVIDIA RTX 4060",
        "ram_gb": 32,
        "storage_gb": 1000,
        "monthly_price_egp": 5200,
        "description": "Mobile creator workstation with dedicated RTX graphics for graphic designers and video editors on the move.",
        "is_active": True,
    },
    {
        "slug": "laptop-cad-mobile",
        "name": "CAD Mobile Workstation",
        "category": "laptop_workstation",
        "use_cases": "cad,video_editing",
        "cpu": "Intel Core i9-14900HX",
        "gpu": "NVIDIA RTX 4070",
        "ram_gb": 64,
        "storage_gb": 2000,
        "monthly_price_egp": 7500,
        "description": "Flagship mobile workstation capable of running 3D CAD, simulations, and heavy editing workflows anywhere.",
        "is_active": True,
    },
]


def seed_products(session: Session) -> dict[str, int]:
    created = 0
    updated = 0

    for item in SAMPLE_PRODUCTS:
        existing = session.scalar(select(Product).where(Product.slug == item["slug"]))
        if existing is None:
            session.add(Product(**item))
            created += 1
        else:
            for field, value in item.items():
                setattr(existing, field, value)
            updated += 1

    session.commit()
    return {"created": created, "updated": updated}


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    with Session(engine) as session:
        result = seed_products(session)
    print(f"Seeded products: {result['created']} created, {result['updated']} updated.")
