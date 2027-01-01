import os
import shutil
from pathlib import Path
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = Path(__file__).resolve().parent
SEED_DB_PATH = BASE_DIR / "cratevia.db"
if os.getenv("VERCEL"):
    DB_PATH = Path("/tmp/cratevia.db")
    if not DB_PATH.exists() and SEED_DB_PATH.exists():
        shutil.copy2(SEED_DB_PATH, DB_PATH)
else:
    DB_PATH = SEED_DB_PATH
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
        if "phone" not in columns:
            conn.execute(
                text("ALTER TABLE enquiries ADD COLUMN phone VARCHAR(40) DEFAULT '' NOT NULL")
            )
        if "status" not in columns:
            conn.execute(
                text("ALTER TABLE enquiries ADD COLUMN status VARCHAR(30) DEFAULT 'new' NOT NULL")
            )
        if "created_at" not in columns:
            conn.execute(
                text("ALTER TABLE enquiries ADD COLUMN created_at VARCHAR(40) DEFAULT '' NOT NULL")
            )

        admin_cols = {
            row[1] for row in conn.execute(text("PRAGMA table_info(admin_users)")).fetchall()
        }
        if admin_cols and "role" not in admin_cols:
            conn.execute(
                text("ALTER TABLE admin_users ADD COLUMN role VARCHAR(24) DEFAULT 'company_admin' NOT NULL")
            )

        quote_cols = {
            row[1] for row in conn.execute(text("PRAGMA table_info(quotations)")).fetchall()
        }
        if quote_cols and "stage_history_json" not in quote_cols:
            conn.execute(
                text("ALTER TABLE quotations ADD COLUMN stage_history_json TEXT DEFAULT '[]' NOT NULL")
            )
        if quote_cols and "actual_cost" not in quote_cols:
            conn.execute(
                text("ALTER TABLE quotations ADD COLUMN actual_cost INTEGER DEFAULT 0 NOT NULL")
            )
        if quote_cols and "extra_expenses" not in quote_cols:
            conn.execute(
                text("ALTER TABLE quotations ADD COLUMN extra_expenses INTEGER DEFAULT 0 NOT NULL")
            )
        if quote_cols and "created_by_name" not in quote_cols:
            conn.execute(
                text("ALTER TABLE quotations ADD COLUMN created_by_name VARCHAR(120) DEFAULT '' NOT NULL")
            )
        if quote_cols and "discount_type" not in quote_cols:
            conn.execute(
                text("ALTER TABLE quotations ADD COLUMN discount_type VARCHAR(16) DEFAULT 'none' NOT NULL")
            )
        if quote_cols and "discount_value" not in quote_cols:
            conn.execute(
                text("ALTER TABLE quotations ADD COLUMN discount_value REAL DEFAULT 0 NOT NULL")
            )
        if quote_cols and "discount_label" not in quote_cols:
            conn.execute(
                text("ALTER TABLE quotations ADD COLUMN discount_label VARCHAR(100) DEFAULT '' NOT NULL")
            )
