import os
import shutil
from pathlib import Path
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = Path(__file__).resolve().parent
SEED_DB_PATH = BASE_DIR / "cratevia.db"

_raw_pg_url = (
    os.getenv("DATABASE_URL_POOLED")
    or os.getenv("POSTGRES_URL")
    or os.getenv("DATABASE_URL")
    or ""
).strip()

# Normalize legacy postgres:// scheme for SQLAlchemy 2.x
if _raw_pg_url.startswith("postgres://"):
    _raw_pg_url = "postgresql://" + _raw_pg_url[len("postgres://"):]

IS_POSTGRES = _raw_pg_url.startswith("postgresql://") or _raw_pg_url.startswith("postgresql+")

if IS_POSTGRES:
    DATABASE_URL = _raw_pg_url
    DB_PATH = SEED_DB_PATH
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_recycle=300,
        pool_size=2,
        max_overflow=3,
    )
else:
    if os.getenv("VERCEL"):
        DB_PATH = Path("/tmp/cratevia.db")
        if not DB_PATH.exists() and SEED_DB_PATH.exists():
            shutil.copy2(SEED_DB_PATH, DB_PATH)
    else:
        DB_PATH = SEED_DB_PATH
    DATABASE_URL = f"sqlite:///{DB_PATH}"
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


def _table_columns(inspector, table_name: str) -> set[str]:
    if not inspector.has_table(table_name):
        return set()
    return {col["name"] for col in inspector.get_columns(table_name)}


def _add_column_if_missing(conn, table: str, existing: set[str], col: str, ddl_type: str) -> None:
    if not existing or col in existing:
        return
    if IS_POSTGRES:
        conn.execute(text(f'ALTER TABLE "{table}" ADD COLUMN IF NOT EXISTS "{col}" {ddl_type}'))
    else:
        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {ddl_type}"))


def ensure_legacy_migrations():
    """Safely add new optional columns to pre-existing tables without dropping data."""
    inspector = inspect(engine)
    enq_cols = _table_columns(inspector, "enquiries")
    admin_cols = _table_columns(inspector, "admin_users")
    quote_cols = _table_columns(inspector, "quotations")
    float_type = "DOUBLE PRECISION" if IS_POSTGRES else "REAL"

    with engine.begin() as conn:
        _add_column_if_missing(conn, "enquiries", enq_cols, "phone", "VARCHAR(40) DEFAULT '' NOT NULL")
        _add_column_if_missing(conn, "enquiries", enq_cols, "status", "VARCHAR(30) DEFAULT 'new' NOT NULL")
        _add_column_if_missing(conn, "enquiries", enq_cols, "created_at", "VARCHAR(40) DEFAULT '' NOT NULL")

        _add_column_if_missing(
            conn, "admin_users", admin_cols, "role", "VARCHAR(24) DEFAULT 'company_admin' NOT NULL"
        )

        _add_column_if_missing(
            conn, "quotations", quote_cols, "stage_history_json", "TEXT DEFAULT '[]' NOT NULL"
        )
        _add_column_if_missing(conn, "quotations", quote_cols, "actual_cost", "INTEGER DEFAULT 0 NOT NULL")
        _add_column_if_missing(conn, "quotations", quote_cols, "extra_expenses", "INTEGER DEFAULT 0 NOT NULL")
        _add_column_if_missing(
            conn, "quotations", quote_cols, "created_by_name", "VARCHAR(120) DEFAULT '' NOT NULL"
        )
        _add_column_if_missing(
            conn, "quotations", quote_cols, "discount_type", "VARCHAR(16) DEFAULT 'none' NOT NULL"
        )
        _add_column_if_missing(
            conn, "quotations", quote_cols, "discount_value", f"{float_type} DEFAULT 0 NOT NULL"
        )
        _add_column_if_missing(
            conn, "quotations", quote_cols, "discount_label", "VARCHAR(100) DEFAULT '' NOT NULL"
        )
