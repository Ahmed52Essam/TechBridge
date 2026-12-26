from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import Session


db_path = Path(__file__).with_name("techbridge.db")
engine = create_engine(f"sqlite:///{db_path.as_posix()}")

def get_session():
    with Session(engine) as session:
        yield session