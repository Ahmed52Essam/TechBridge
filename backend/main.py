from fastapi import FastAPI
from routers import router
from database import engine
from models import Base

Base.metadata.create_all(bind=engine)

app = FastAPI()
app.include_router(router)

@app.get("/")
def home():
    return {"message": "Welcome to TechBridge!"}