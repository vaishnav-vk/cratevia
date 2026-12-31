import base64
import hashlib
import hmac
import io
import json
import os
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Deque, Dict, Optional, Tuple

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from database import get_db
from models import AdminSession, AdminUser

BASE_DIR = Path(__file__).resolve().parent
IS_VERCEL = bool(os.getenv("VERCEL"))
UPLOAD_DIR = Path("/tmp/cratevia_uploads") if IS_VERCEL else (BASE_DIR / "uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
# Ensure upload directory is non-executable on POSIX systems
try:
    os.chmod(UPLOAD_DIR, 0o750)
except OSError:
    pass

SESSION_COOKIE_NAME = "cratevia_session"
SESSION_TTL_HOURS = 12
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_IMAGE_DIMENSION = 4096

# Default to Secure cookies behind Vercel HTTPS; override with COOKIE_SECURE env var.
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "true" if IS_VERCEL else "false").lower() == "true"

ALLOWED_IMAGE_FORMATS = {
    "JPEG": (".jpg", "image/jpeg"),
    "PNG": (".png", "image/png"),
    "WEBP": (".webp", "image/webp"),
}

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def hash_session_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _session_signing_secret() -> Optional[bytes]:
    raw = (os.getenv("SESSION_SECRET") or "").strip()
    if raw:
        return raw.encode("utf-8")
    return None


def _pw_tag(password_hash: str) -> str:
    return hashlib.sha256((password_hash or "").encode("utf-8")).hexdigest()[:16]


def _b64u_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def _b64u_decode(text: str) -> bytes:
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode((text + pad).encode("ascii"))


def _sign_stateless_token(user: AdminUser, csrf_token: str, expires_at: datetime) -> str:
    secret = _session_signing_secret()
    assert secret is not None
    payload = {
        "uid": user.id,
        "u": user.username,
        "exp": int(expires_at.timestamp()),
        "csrf": csrf_token,
        "pwt": _pw_tag(user.password_hash),
    }
    body = _b64u_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64u_encode(hmac.new(secret, body.encode("ascii"), hashlib.sha256).digest())
    return f"v1.{body}.{sig}"


def _verify_stateless_token(raw_token: str, db: Session) -> Optional[Tuple[AdminSession, AdminUser]]:
    secret = _session_signing_secret()
    if not secret or not raw_token or not raw_token.startswith("v1."):
        return None
    parts = raw_token.split(".")
    if len(parts) != 3:
        return None
    _, body, sig = parts
    expected = _b64u_encode(hmac.new(secret, body.encode("ascii"), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        payload = json.loads(_b64u_decode(body).decode("utf-8"))
        exp = int(payload["exp"])
        uid = int(payload["uid"])
        csrf = str(payload["csrf"])
        pwt = str(payload["pwt"])
    except (ValueError, KeyError, TypeError):
        return None
    if exp <= int(datetime.now(timezone.utc).timestamp()):
        return None
    user = db.query(AdminUser).filter(AdminUser.id == uid).first()
    if not user or not hmac.compare_digest(pwt, _pw_tag(user.password_hash)):
        return None
    # Lightweight transient AdminSession object so all FastAPI dependencies work identically
    session_obj = AdminSession(
        token_hash=hash_session_token(raw_token),
        csrf_token=csrf,
        user_id=user.id,
        expires_at=datetime.fromtimestamp(exp, tz=timezone.utc).isoformat(),
    )
    return session_obj, user


def create_session(db: Session, user_id: int) -> Tuple[str, str, datetime]:
    csrf_token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=SESSION_TTL_HOURS)
    if _session_signing_secret() is not None:
        user = db.query(AdminUser).filter(AdminUser.id == user_id).first()
        if user:
            raw_token = _sign_stateless_token(user, csrf_token, expires_at)
            # Also store locally for visibility/revocation on single-node instances
            try:
                db.add(
                    AdminSession(
                        token_hash=hash_session_token(raw_token),
                        csrf_token=csrf_token,
                        user_id=user_id,
                        expires_at=expires_at.isoformat(),
                    )
                )
                db.commit()
            except Exception:
                db.rollback()
            return raw_token, csrf_token, expires_at

    raw_token = secrets.token_urlsafe(32)
    session = AdminSession(
        token_hash=hash_session_token(raw_token),
        csrf_token=csrf_token,
        user_id=user_id,
        expires_at=expires_at.isoformat(),
    )
    db.add(session)
    db.commit()
    return raw_token, csrf_token, expires_at


def get_valid_session(request: Request, db: Session) -> Optional[Tuple[AdminSession, AdminUser]]:
    raw_token = request.cookies.get(SESSION_COOKIE_NAME)
    if not raw_token:
        return None
    # Stateless HMAC verification first so Vercel multi-instance Lambdas share sessions cleanly
    stateless = _verify_stateless_token(raw_token, db)
    if stateless is not None:
        return stateless
    token_hash = hash_session_token(raw_token)
    session = db.query(AdminSession).filter(AdminSession.token_hash == token_hash).first()
    if not session:
        return None
    try:
        expires_at = datetime.fromisoformat(session.expires_at)
    except ValueError:
        db.delete(session)
        db.commit()
        return None
    if expires_at <= datetime.now(timezone.utc):
        db.delete(session)
        db.commit()
        return None
    user = db.query(AdminUser).filter(AdminUser.id == session.user_id).first()
    if not user:
        db.delete(session)
        db.commit()
        return None
    return session, user


def require_admin(request: Request, db: Session = Depends(get_db)) -> Tuple[AdminSession, AdminUser]:
    result = get_valid_session(request, db)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    return result


def require_admin_csrf(
    request: Request, db: Session = Depends(get_db)
) -> Tuple[AdminSession, AdminUser]:
    session, user = require_admin(request, db)
    presented = request.headers.get("X-CSRF-Token", "")
    if not presented or not hmac.compare_digest(presented, session.csrf_token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or missing CSRF token.",
        )
    return session, user


def require_super_admin(
    auth: Tuple[AdminSession, AdminUser] = Depends(require_admin),
) -> Tuple[AdminSession, AdminUser]:
    session, user = auth
    if (user.role or "company_admin") != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin privileges required.",
        )
    return session, user


def require_super_admin_csrf(
    auth: Tuple[AdminSession, AdminUser] = Depends(require_admin_csrf),
) -> Tuple[AdminSession, AdminUser]:
    session, user = auth
    if (user.role or "company_admin") != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin privileges required.",
        )
    return session, user


# TODO(security): Replace in-memory rate limiter with Redis in multi-worker production.
_rate_buckets: Dict[str, Deque[float]] = defaultdict(deque)


def check_rate_limit(key: str, max_requests: int, window_seconds: int) -> None:
    now = time.monotonic()
    bucket = _rate_buckets[key]
    cutoff = now - window_seconds
    while bucket and bucket[0] < cutoff:
        bucket.popleft()
    if len(bucket) >= max_requests:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait and try again.",
        )
    bucket.append(now)


def sanitize_original_name(filename: str) -> str:
    base = os.path.basename(filename or "upload.png")
    safe = "".join(ch for ch in base if ch.isalnum() or ch in "._- ")
    return (safe.strip() or "upload.png")[:180]


def validate_and_save_image(raw_bytes: bytes, original_filename: str) -> Tuple[str, str, str, int]:
    """Validate actual image bytes with Pillow, re-encode to strip metadata/payloads,
    and save with a random UUID filename outside the web root."""
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="Image exceeds the 5 MB size limit.")

    # Verify image format & structure
    try:
        with Image.open(io.BytesIO(raw_bytes)) as probe:
            fmt = (probe.format or "").upper()
            if fmt not in ALLOWED_IMAGE_FORMATS:
                raise HTTPException(
                    status_code=400,
                    detail="Only JPEG, PNG, and WebP images are allowed.",
                )
            width, height = probe.size
            if width <= 0 or height <= 0 or width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION:
                raise HTTPException(
                    status_code=400,
                    detail=f"Image dimensions must be between 1 and {MAX_IMAGE_DIMENSION}px.",
                )
            probe.verify()
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid or corrupted image file.")

    ext, mime_type = ALLOWED_IMAGE_FORMATS[fmt]
    stored_name = f"{secrets.token_hex(16)}{ext}"
    dest = (UPLOAD_DIR / stored_name).resolve()
    upload_root = UPLOAD_DIR.resolve()
    if not str(dest).startswith(str(upload_root) + os.sep):
        raise HTTPException(status_code=400, detail="Invalid destination path.")

    # Full decode + clean re-encode to strip EXIF/metadata and prevent polyglot payloads.
    # TODO(security): Integrate antivirus/malware scanning in production deployments.
    out_buf = io.BytesIO()
    with Image.open(io.BytesIO(raw_bytes)) as img:
        if fmt == "JPEG":
            if img.mode not in ("RGB", "L"):
                img = img.convert("RGB")
            img.save(out_buf, format="JPEG", quality=88, optimize=True)
        elif fmt == "PNG":
            if img.mode not in ("RGB", "RGBA", "L", "LA", "P"):
                img = img.convert("RGBA")
            img.save(out_buf, format="PNG", optimize=True)
        else:
            if img.mode not in ("RGB", "RGBA"):
                img = img.convert("RGBA")
            img.save(out_buf, format="WEBP", quality=86, method=4)

    clean_bytes = out_buf.getvalue()
    with open(dest, "wb") as f:
        f.write(clean_bytes)
    try:
        os.chmod(dest, 0o640)
    except OSError:
        pass

    return stored_name, sanitize_original_name(original_filename), mime_type, len(clean_bytes)


def resolve_safe_upload_path(stored_name: str) -> Path:
    if not stored_name or "/" in stored_name or "\\" in stored_name or ".." in stored_name:
        raise HTTPException(status_code=404, detail="File not found.")
    candidate = (UPLOAD_DIR / os.path.basename(stored_name)).resolve()
    upload_root = UPLOAD_DIR.resolve()
    if not str(candidate).startswith(str(upload_root) + os.sep) or not candidate.is_file():
        raise HTTPException(status_code=404, detail="File not found.")
    return candidate
