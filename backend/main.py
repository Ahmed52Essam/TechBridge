from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from config import settings
from routers import router
from database import engine
from models import Base

Base.metadata.create_all(bind=engine)

app = FastAPI()

if settings.allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

app.include_router(router)

@app.get("/")
def home():
    return {"message": "Welcome to TechBridge!"}