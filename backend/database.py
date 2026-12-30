from pathlib import Path
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "cratevia.db"
DATABASE_URL = f"sqlite:///{DB_PATH}"

# TODO(security): For production, migrate from local SQLite to a dedicated database
# server (e.g., PostgreSQL) with a least-privilege app role and TLS/mTLS.
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_legacy_migrations():
    """Safely add new optional columns to pre-existing tables without dropping data."""
    with engine.begin() as conn:
        result = conn.execute(text("PRAGMA table_info(enquiries)"))
        columns = {row[1] for row in result.fetchall()}
        if "status" not in columns:
            conn.execute(
                text("ALTER TABLE enquiries ADD COLUMN status VARCHAR(30) DEFAULT 'new' NOT NULL")
            )
        if "created_at" not in columns:
            conn.execute(
                text("ALTER TABLE enquiries ADD COLUMN created_at VARCHAR(40) DEFAULT '' NOT NULL")
            )
