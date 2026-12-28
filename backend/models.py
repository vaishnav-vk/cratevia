
from sqlalchemy import Column, Integer, String, Text
from database import Base


class Enquiry(Base):
    __tablename__ = "enquiries"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), nullable=False)
    service = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
