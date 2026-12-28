
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr

from database import engine, Base, get_db
from models import Enquiry

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Cratevia API")

# Allow Angular frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# Enquiry request model
class EnquiryCreate(BaseModel):
    name: str
    email: EmailStr
    service: str
    message: str


# Home API
@app.get("/")
def home():
    return {
        "message": "Welcome to Cratevia Backend!"
    }


# Test API
@app.get("/api/test")
def test_api():
    return {
        "status": "success",
        "message": "Angular and Python can communicate!"
    }


# POST API - Save enquiry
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


# GET API - View all enquiries
@app.get("/api/enquiries")
def get_enquiries(db: Session = Depends(get_db)):
    enquiries = db.query(Enquiry).order_by(
        Enquiry.id.desc()
    ).all()

    return enquiries
