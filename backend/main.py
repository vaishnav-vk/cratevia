
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import engine
from database import Base
import models

from fastapi import Depends
from sqlalchemy.orm import Session
from database import SessionLocal
from models import Enquiry
from database import get_db

from pydantic import BaseModel, EmailStr


class EnquiryCreate(BaseModel):
    name: str
    email: EmailStr
    service: str
    message: str

app = FastAPI(title="Cratevia API")

# Create database tables
Base.metadata.create_all(bind=engine)

# Allow Angular frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def home():
    return {
        "message": "Welcome to Cratevia Backend!"
    }


@app.get("/api/test")
def test_api():
    return {
        "status": "success",
        "message": "Angular and Python can communicate!"
    }


@app.post("/api/enquiries")
def create_enquiry(
    data: EnquiryCreate,
    db: Session = Depends(get_db)
):
    new_enquiry = Enquiry(
        name=data.name,
        email=data.email,
        service=data.service,
        message=data.message
    )

    db.add(new_enquiry)
    db.commit()
    db.refresh(new_enquiry)

    return {
        "status": "success",
        "message": "Enquiry saved successfully",
        "id": new_enquiry.id
    }