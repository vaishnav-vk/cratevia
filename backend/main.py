import json
import re
from typing import List

from fastapi import Depends, FastAPI, File, HTTPException, Request, Response, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database import Base, IS_POSTGRES, SEED_DB_PATH, SessionLocal, engine, ensure_legacy_migrations, get_db
from models import (
    AdminSession,
    AdminUser,
    CalculatorSettings,
    Enquiry,
    ExpenseRecord,
    FancyNumber,
    MediaFile,
    PortfolioItem,
    Quotation,
    ServiceItem,
    SiteSettings,
    Testimonial,
    VendorContact,
    utc_now_iso,
)
from schemas import (
    AdminLoginRequest,
    AdminRoleUpdateRequest,
    AdminSetupRequest,
    AdminUserCreateRequest,
    AdminUserOut,
    ClothBagEstimateRequest,
    ClothBagSettingsUpdate,
    EnquiryCreate,
    EnquiryOut,
    EnquiryStatusUpdate,
    ExpenseCreate,
    ExpenseOut,
    FancyNumberCreateUpdate,
    FancyNumberOut,
    PortfolioCreateUpdate,
    PortfolioOut,
    QuotationCreateUpdate,
    QuotationOut,
    QuotationStatusUpdate,
    PaperBagEstimateRequest,
    ServiceCreateUpdate,
    ServiceOut,
    ServiceReorderRequest,
    SiteSettingsPayload,
    TestimonialCreateUpdate,
    TestimonialOut,
    VendorCreateUpdate,
    VendorOut,
)
from security import (
    COOKIE_SECURE,
    MAX_UPLOAD_BYTES,
    SESSION_COOKIE_NAME,
    check_rate_limit,
    create_session,
    get_valid_session,
    hash_password,
    require_admin,
    require_admin_csrf,
    require_super_admin,
    require_super_admin_csrf,
    resolve_safe_upload_path,
    validate_and_save_image,
    verify_password,
)
from seed import seed_admin_from_sqlite_if_empty, seed_database, seed_quotations_from_sqlite_if_empty
from live_numbers import sync_live_numbers
from paper_bag_pricing import calculate_estimate, get_public_meta
from cloth_bag_pricing import calculate_cloth_estimate, get_cloth_meta

# Create tables & migrate legacy columns safely without dropping existing data
Base.metadata.create_all(bind=engine)
ensure_legacy_migrations()

with SessionLocal() as _db:
    if IS_POSTGRES:
        seed_admin_from_sqlite_if_empty(_db, SEED_DB_PATH)
        seed_quotations_from_sqlite_if_empty(_db, SEED_DB_PATH)
    seed_database(_db)
    # Attach official Cratevia logos if no custom logo has been uploaded yet
    _settings = _db.query(SiteSettings).filter(SiteSettings.id == 1).first()
    if _settings:
        changed = False
        if not _settings.logo_light_url:
            _settings.logo_light_url = "assets/brand/logo-wordmark-light.png"
            changed = True
        if not _settings.logo_dark_url:
            _settings.logo_dark_url = "assets/brand/logo-wordmark-dark.png"
            changed = True
        if changed:
            _db.commit()

app = FastAPI(title="Cratevia API", docs_url="/docs", redoc_url=None)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:4200",
        "http://127.0.0.1:4200",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response: Response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if request.url.path.startswith("/api/admin"):
        response.headers["Cache-Control"] = "no-store"
    return response


def _serialize_settings(row: SiteSettings) -> dict:
    try:
        process_steps = json.loads(row.process_steps_json or "[]")
    except json.JSONDecodeError:
        process_steps = []
    return {
        "brand_name": row.brand_name,
        "brand_tagline": row.brand_tagline,
        "logo_light_url": row.logo_light_url,
        "logo_dark_url": row.logo_dark_url,
        "accent_color": row.accent_color,
        "accent_hover_color": row.accent_hover_color,
        "light_bg_color": row.light_bg_color,
        "dark_bg_color": row.dark_bg_color,
        "hero_eyebrow": row.hero_eyebrow,
        "hero_title_line1": row.hero_title_line1,
        "hero_title_line2": row.hero_title_line2,
        "hero_title_accent": row.hero_title_accent,
        "hero_description": row.hero_description,
        "hero_cta_text": row.hero_cta_text,
        "hero_cta_link": row.hero_cta_link,
        "hero_secondary_cta_text": row.hero_secondary_cta_text,
        "hero_secondary_cta_link": row.hero_secondary_cta_link,
        "hero_image_url": row.hero_image_url,
        "hero_image_caption": row.hero_image_caption,
        "services_section_eyebrow": row.services_section_eyebrow,
        "services_section_title": row.services_section_title,
        "services_section_subtitle": row.services_section_subtitle,
        "story_eyebrow": row.story_eyebrow,
        "story_title": row.story_title,
        "story_subtitle": row.story_subtitle,
        "story_body_1": row.story_body_1,
        "story_body_2": row.story_body_2,
        "story_location": row.story_location,
        "story_image_url": row.story_image_url,
        "story_stat_1_num": row.story_stat_1_num,
        "story_stat_1_label": row.story_stat_1_label,
        "story_stat_2_num": row.story_stat_2_num,
        "story_stat_2_label": row.story_stat_2_label,
        "story_stat_3_num": row.story_stat_3_num,
        "story_stat_3_label": row.story_stat_3_label,
        "numbers_section_eyebrow": row.numbers_section_eyebrow,
        "numbers_section_title": row.numbers_section_title,
        "numbers_section_subtitle": row.numbers_section_subtitle,
        "process_eyebrow": row.process_eyebrow,
        "process_title": row.process_title,
        "process_subtitle": row.process_subtitle,
        "process_steps": process_steps,
        "cta_eyebrow": row.cta_eyebrow,
        "cta_title": row.cta_title,
        "cta_description": row.cta_description,
        "cta_button_text": row.cta_button_text,
        "cta_image_url": row.cta_image_url,
        "contact_email": row.contact_email,
        "contact_phone": row.contact_phone,
        "contact_whatsapp": row.contact_whatsapp,
        "contact_address": row.contact_address,
        "social_instagram": row.social_instagram,
        "footer_tagline": row.footer_tagline,
        "updated_at": row.updated_at,
    }


def _slugify(title: str, db: Session, exclude_id: int | None = None) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-") or "service"
    slug = base
    counter = 2
    while True:
        q = db.query(ServiceItem).filter(ServiceItem.slug == slug)
        if exclude_id is not None:
            q = q.filter(ServiceItem.id != exclude_id)
        if not q.first():
            return slug
        slug = f"{base}-{counter}"
        counter += 1


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


# ==========================================
# Public Selling-Price-Only Bag Estimates
# (Rate-limited; NEVER returns vendor rates or markup!)
# ==========================================

@app.post("/api/public/paper-bag-estimate")
def public_paper_bag_estimate(
    payload: PaperBagEstimateRequest,
    request: Request,
):
    check_rate_limit(f"pub_pb:{_client_ip(request)}", max_requests=40, window_seconds=60)
    return calculate_estimate(
        size=payload.size,
        qty=payload.qty,
        gold=payload.gold,
        color_print=payload.color_print,
        buffer_per_bag=payload.buffer_per_bag,
        unit=payload.unit,
        width=payload.width,
        height=payload.height,
        gusset=payload.gusset,
        selected_index=payload.selected_index,
    )


@app.post("/api/public/cloth-bag-estimate")
def public_cloth_bag_estimate(
    payload: ClothBagEstimateRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    check_rate_limit(f"pub_cb:{_client_ip(request)}", max_requests=40, window_seconds=60)
    return calculate_cloth_estimate(
        size=payload.size,
        qty=payload.qty,
        variant_index=payload.variant_index,
        print_type=payload.print_type,
        sides=payload.sides,
        markup_per_bag=_get_cloth_markup(db),
        buffer_per_bag=0.0,
    )


# ==========================================
# Public Endpoints
# ==========================================

@app.get("/")
def home():
    return {"message": "Welcome to Cratevia API"}


@app.get("/api/test")
def test_api():
    return {"status": "success", "message": "Angular and Python can communicate!"}


@app.get("/api/fancy-numbers/live")
def get_live_fancy_numbers(request: Request, refresh: int = 0):
    check_rate_limit(f"live_numbers:{_client_ip(request)}", max_requests=60, window_seconds=60)
    return sync_live_numbers(force_refresh=(refresh == 1))


@app.get("/api/site")
def get_public_site_data(db: Session = Depends(get_db)):
    settings = db.query(SiteSettings).filter(SiteSettings.id == 1).first()
    if not settings:
        seed_database(db)
        settings = db.query(SiteSettings).filter(SiteSettings.id == 1).first()

    services = (
        db.query(ServiceItem)
        .filter(ServiceItem.is_active == True)  # noqa: E712
        .order_by(ServiceItem.display_order.asc(), ServiceItem.id.asc())
        .all()
    )
    home_services = [s for s in services if s.is_featured_on_home]

    portfolio = (
        db.query(PortfolioItem)
        .filter(PortfolioItem.is_active == True)  # noqa: E712
        .order_by(PortfolioItem.display_order.asc(), PortfolioItem.id.asc())
        .all()
    )
    numbers = (
        db.query(FancyNumber)
        .order_by(FancyNumber.display_order.asc(), FancyNumber.id.asc())
        .all()
    )
    testimonials = (
        db.query(Testimonial)
        .filter(Testimonial.is_active == True, Testimonial.is_featured_on_home == True)  # noqa: E712
        .order_by(Testimonial.display_order.asc(), Testimonial.id.asc())
        .all()
    )

    return {
        "settings": _serialize_settings(settings),
        "home_services": [ServiceOut.model_validate(s).model_dump() for s in home_services],
        "services": [ServiceOut.model_validate(s).model_dump() for s in services],
        "portfolio": [PortfolioOut.model_validate(p).model_dump() for p in portfolio],
        "fancy_numbers": [FancyNumberOut.model_validate(n).model_dump() for n in numbers],
        "testimonials": [TestimonialOut.model_validate(t).model_dump() for t in testimonials],
    }


@app.post("/api/enquiries")
def create_enquiry(
    data: EnquiryCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    check_rate_limit(f"enquiry:{_client_ip(request)}", max_requests=10, window_seconds=60)
    new_enquiry = Enquiry(
        name=data.name.strip(),
        phone=data.phone.strip(),
        email=str(data.email).strip(),
        service=data.service.strip(),
        message=data.message.strip(),
        status="new",
        created_at=utc_now_iso(),
    )
    db.add(new_enquiry)
    db.commit()
    db.refresh(new_enquiry)
    return {
        "status": "success",
        "message": "Enquiry saved successfully",
        "id": new_enquiry.id,
    }


@app.get("/api/media/{stored_name}")
def serve_media(stored_name: str, db: Session = Depends(get_db)):
    path = resolve_safe_upload_path(stored_name)
    record = db.query(MediaFile).filter(MediaFile.stored_name == stored_name).first()
    mime_type = record.mime_type if record else "application/octet-stream"
    # TODO(security): Public site images are served inline so <img> tags render them.
    # Uploads are strictly validated, restricted to PNG/JPEG/WebP (no SVG/HTML),
    # and re-encoded via Pillow to strip active content and metadata.
    return FileResponse(
        path=path,
        media_type=mime_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=86400",
        },
    )


# ==========================================
# Admin Auth Endpoints
# ==========================================

@app.get("/api/admin/status")
def admin_status(request: Request, db: Session = Depends(get_db)):
    has_admin = db.query(AdminUser).count() > 0
    valid = get_valid_session(request, db)
    if valid:
        session, user = valid
        return {
            "has_admin": has_admin,
            "authenticated": True,
            "username": user.username,
            "role": user.role or "company_admin",
            "csrf_token": session.csrf_token,
        }
    return {
        "has_admin": has_admin,
        "authenticated": False,
    }


@app.post("/api/admin/setup")
def admin_setup(
    payload: AdminSetupRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    check_rate_limit(f"setup:{_client_ip(request)}", max_requests=5, window_seconds=300)
    if db.query(AdminUser).count() > 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin account already exists. Please sign in.",
        )
    # TODO(security): Add leaked-password checking, MFA (TOTP), and OAuth/OIDC for production.
    user = AdminUser(
        username=payload.username,
        password_hash=hash_password(payload.password),
        role="super_admin",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    raw_token, csrf_token, expires_at = create_session(db, user.id)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=12 * 3600,
        expires=expires_at,
        path="/",
    )
    return {
        "authenticated": True,
        "username": user.username,
        "role": user.role,
        "csrf_token": csrf_token,
    }


@app.post("/api/admin/login")
def admin_login(
    payload: AdminLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    check_rate_limit(f"login:{_client_ip(request)}", max_requests=10, window_seconds=300)
    user = db.query(AdminUser).filter(AdminUser.username == payload.username.strip().lower()).first()
    if not user or not verify_password(user.password_hash, payload.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    raw_token, csrf_token, expires_at = create_session(db, user.id)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=12 * 3600,
        expires=expires_at,
        path="/",
    )
    return {
        "authenticated": True,
        "username": user.username,
        "role": user.role or "company_admin",
        "csrf_token": csrf_token,
    }


@app.post("/api/admin/logout")
def admin_logout(
    request: Request,
    response: Response,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    session, user = auth
    # Invalidate all sessions for this user on logout
    db.query(AdminSession).filter(AdminSession.user_id == user.id).delete()
    db.commit()
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
    )
    return {"authenticated": False}


# ==========================================
# Admin Users Management (Super Admin Only!)
# ==========================================

@app.get("/api/admin/users", response_model=List[AdminUserOut])
def admin_list_users(auth=Depends(require_super_admin), db: Session = Depends(get_db)):
    _, current_user = auth
    users = db.query(AdminUser).order_by(AdminUser.role.desc(), AdminUser.id.asc()).all()
    return [
        AdminUserOut(
            id=u.id,
            username=u.username,
            role=u.role or "company_admin",
            created_at=u.created_at,
            is_current=(u.id == current_user.id),
        )
        for u in users
    ]


@app.post("/api/admin/users", response_model=AdminUserOut, status_code=201)
def admin_create_user(
    payload: AdminUserCreateRequest,
    auth=Depends(require_super_admin_csrf),
    db: Session = Depends(get_db),
):
    existing = db.query(AdminUser).filter(AdminUser.username == payload.username).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An admin account with this username already exists.",
        )
    # TODO(security): Add leaked-password checking, OAuth/OIDC, and MFA in production.
    user = AdminUser(
        username=payload.username,
        password_hash=hash_password(payload.password),
        role=payload.role,
        created_at=utc_now_iso(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return AdminUserOut(
        id=user.id,
        username=user.username,
        role=user.role,
        created_at=user.created_at,
        is_current=False,
    )


@app.patch("/api/admin/users/{user_id}", response_model=AdminUserOut)
def admin_update_user_role(
    user_id: int,
    payload: AdminRoleUpdateRequest,
    auth=Depends(require_super_admin_csrf),
    db: Session = Depends(get_db),
):
    _, current_user = auth
    target = db.query(AdminUser).filter(AdminUser.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Admin user not found.")
    if target.id == current_user.id and payload.role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot demote your own super admin account.",
        )
    if target.role == "super_admin" and payload.role != "super_admin":
        super_count = db.query(AdminUser).filter(AdminUser.role == "super_admin").count()
        if super_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="At least one super admin must remain.",
            )
    target.role = payload.role
    db.commit()
    db.refresh(target)
    return AdminUserOut(
        id=target.id,
        username=target.username,
        role=target.role,
        created_at=target.created_at,
        is_current=(target.id == current_user.id),
    )


@app.delete("/api/admin/users/{user_id}")
def admin_delete_user(
    user_id: int,
    auth=Depends(require_super_admin_csrf),
    db: Session = Depends(get_db),
):
    _, current_user = auth
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete the admin account you are currently signed in with.",
        )
    target = db.query(AdminUser).filter(AdminUser.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Admin user not found.")
    if target.role == "super_admin":
        super_count = db.query(AdminUser).filter(AdminUser.role == "super_admin").count()
        if super_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="At least one super admin must remain.",
            )
    # Immediately invalidate all active sessions belonging to the removed admin
    db.query(AdminSession).filter(AdminSession.user_id == target.id).delete()
    db.delete(target)
    db.commit()
    return {"status": "deleted", "id": user_id}


# ==========================================
# Admin Settings Endpoints
# ==========================================

@app.get("/api/admin/settings")
def admin_get_settings(auth=Depends(require_admin), db: Session = Depends(get_db)):
    row = db.query(SiteSettings).filter(SiteSettings.id == 1).first()
    return _serialize_settings(row)


@app.put("/api/admin/settings")
def admin_update_settings(
    payload: SiteSettingsPayload,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    row = db.query(SiteSettings).filter(SiteSettings.id == 1).first()
    if not row:
        seed_database(db)
        row = db.query(SiteSettings).filter(SiteSettings.id == 1).first()

    data = payload.model_dump()
    process_steps = data.pop("process_steps", [])
    for key, value in data.items():
        setattr(row, key, value)
    row.process_steps_json = json.dumps(process_steps)
    row.updated_at = utc_now_iso()
    db.commit()
    db.refresh(row)
    return _serialize_settings(row)


# ==========================================
# Admin Services Endpoints
# ==========================================

@app.get("/api/admin/services", response_model=List[ServiceOut])
def admin_list_services(auth=Depends(require_admin), db: Session = Depends(get_db)):
    return (
        db.query(ServiceItem)
        .order_by(ServiceItem.display_order.asc(), ServiceItem.id.asc())
        .all()
    )


@app.post("/api/admin/services", response_model=ServiceOut, status_code=201)
def admin_create_service(
    payload: ServiceCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    slug = payload.slug or _slugify(payload.title, db)
    if db.query(ServiceItem).filter(ServiceItem.slug == slug).first():
        slug = _slugify(slug, db)

    item = ServiceItem(
        title=payload.title.strip(),
        slug=slug,
        category=payload.category.strip(),
        short_description=payload.short_description.strip(),
        full_description=payload.full_description.strip(),
        image_url=payload.image_url.strip(),
        cta_label=payload.cta_label.strip() or "Request Quote",
        cta_link=payload.cta_link.strip() or "/request-a-quote",
        display_order=payload.display_order,
        is_featured_on_home=payload.is_featured_on_home,
        is_wide_card=payload.is_wide_card,
        is_active=payload.is_active,
        created_at=utc_now_iso(),
        updated_at=utc_now_iso(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.put("/api/admin/services/reorder", response_model=List[ServiceOut])
def admin_reorder_services(
    payload: ServiceReorderRequest,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    items = db.query(ServiceItem).all()
    by_id = {item.id: item for item in items}
    for idx, item_id in enumerate(payload.ordered_ids):
        if item_id in by_id:
            by_id[item_id].display_order = idx
            by_id[item_id].updated_at = utc_now_iso()
    db.commit()
    return (
        db.query(ServiceItem)
        .order_by(ServiceItem.display_order.asc(), ServiceItem.id.asc())
        .all()
    )


@app.put("/api/admin/services/{service_id}", response_model=ServiceOut)
def admin_update_service(
    service_id: int,
    payload: ServiceCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(ServiceItem).filter(ServiceItem.id == service_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Service not found.")

    item.title = payload.title.strip()
    if payload.slug:
        item.slug = _slugify(payload.slug, db, exclude_id=item.id)
    item.category = payload.category.strip()
    item.short_description = payload.short_description.strip()
    item.full_description = payload.full_description.strip()
    item.image_url = payload.image_url.strip()
    item.cta_label = payload.cta_label.strip() or "Request Quote"
    item.cta_link = payload.cta_link.strip() or "/request-a-quote"
    item.display_order = payload.display_order
    item.is_featured_on_home = payload.is_featured_on_home
    item.is_wide_card = payload.is_wide_card
    item.is_active = payload.is_active
    item.updated_at = utc_now_iso()
    db.commit()
    db.refresh(item)
    return item


@app.delete("/api/admin/services/{service_id}")
def admin_delete_service(
    service_id: int,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(ServiceItem).filter(ServiceItem.id == service_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Service not found.")
    db.delete(item)
    db.commit()
    return {"status": "deleted", "id": service_id}


# ==========================================
# Admin Portfolio Endpoints
# ==========================================

@app.get("/api/admin/portfolio", response_model=List[PortfolioOut])
def admin_list_portfolio(auth=Depends(require_admin), db: Session = Depends(get_db)):
    return (
        db.query(PortfolioItem)
        .order_by(PortfolioItem.display_order.asc(), PortfolioItem.id.asc())
        .all()
    )


@app.post("/api/admin/portfolio", response_model=PortfolioOut, status_code=201)
def admin_create_portfolio(
    payload: PortfolioCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = PortfolioItem(
        title=payload.title.strip(),
        category=payload.category.strip(),
        project_type=payload.project_type.strip(),
        description=payload.description.strip(),
        image_url=payload.image_url.strip(),
        display_order=payload.display_order,
        is_active=payload.is_active,
        created_at=utc_now_iso(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.put("/api/admin/portfolio/{item_id}", response_model=PortfolioOut)
def admin_update_portfolio(
    item_id: int,
    payload: PortfolioCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(PortfolioItem).filter(PortfolioItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Portfolio item not found.")
    item.title = payload.title.strip()
    item.category = payload.category.strip()
    item.project_type = payload.project_type.strip()
    item.description = payload.description.strip()
    item.image_url = payload.image_url.strip()
    item.display_order = payload.display_order
    item.is_active = payload.is_active
    db.commit()
    db.refresh(item)
    return item


@app.delete("/api/admin/portfolio/{item_id}")
def admin_delete_portfolio(
    item_id: int,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(PortfolioItem).filter(PortfolioItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Portfolio item not found.")
    db.delete(item)
    db.commit()
    return {"status": "deleted", "id": item_id}


# ==========================================
# Admin Fancy Numbers Endpoints
# ==========================================

@app.get("/api/admin/fancy-numbers", response_model=List[FancyNumberOut])
def admin_list_fancy_numbers(auth=Depends(require_admin), db: Session = Depends(get_db)):
    return (
        db.query(FancyNumber)
        .order_by(FancyNumber.display_order.asc(), FancyNumber.id.asc())
        .all()
    )


@app.post("/api/admin/fancy-numbers", response_model=FancyNumberOut, status_code=201)
def admin_create_fancy_number(
    payload: FancyNumberCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = FancyNumber(
        number_display=payload.number_display.strip(),
        category=payload.category.strip(),
        price_label=payload.price_label.strip(),
        status=payload.status,
        notes=payload.notes.strip(),
        is_featured=payload.is_featured,
        display_order=payload.display_order,
        created_at=utc_now_iso(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.put("/api/admin/fancy-numbers/{item_id}", response_model=FancyNumberOut)
def admin_update_fancy_number(
    item_id: int,
    payload: FancyNumberCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(FancyNumber).filter(FancyNumber.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Fancy number not found.")
    item.number_display = payload.number_display.strip()
    item.category = payload.category.strip()
    item.price_label = payload.price_label.strip()
    item.status = payload.status
    item.notes = payload.notes.strip()
    item.is_featured = payload.is_featured
    item.display_order = payload.display_order
    db.commit()
    db.refresh(item)
    return item


@app.delete("/api/admin/fancy-numbers/{item_id}")
def admin_delete_fancy_number(
    item_id: int,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(FancyNumber).filter(FancyNumber.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Fancy number not found.")
    db.delete(item)
    db.commit()
    return {"status": "deleted", "id": item_id}


# ==========================================
# Admin Testimonials Endpoints
# ==========================================

@app.get("/api/admin/testimonials", response_model=List[TestimonialOut])
def admin_list_testimonials(auth=Depends(require_admin), db: Session = Depends(get_db)):
    return (
        db.query(Testimonial)
        .order_by(Testimonial.display_order.asc(), Testimonial.id.asc())
        .all()
    )


@app.post("/api/admin/testimonials", response_model=TestimonialOut, status_code=201)
def admin_create_testimonial(
    payload: TestimonialCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = Testimonial(
        client_name=payload.client_name.strip(),
        company=payload.company.strip(),
        product_name=payload.product_name.strip(),
        quote=payload.quote.strip(),
        rating=payload.rating,
        image_url=payload.image_url.strip(),
        is_featured_on_home=payload.is_featured_on_home,
        display_order=payload.display_order,
        is_active=payload.is_active,
        created_at=utc_now_iso(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.put("/api/admin/testimonials/{item_id}", response_model=TestimonialOut)
def admin_update_testimonial(
    item_id: int,
    payload: TestimonialCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(Testimonial).filter(Testimonial.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Testimonial not found.")
    item.client_name = payload.client_name.strip()
    item.company = payload.company.strip()
    item.product_name = payload.product_name.strip()
    item.quote = payload.quote.strip()
    item.rating = payload.rating
    item.image_url = payload.image_url.strip()
    item.is_featured_on_home = payload.is_featured_on_home
    item.display_order = payload.display_order
    item.is_active = payload.is_active
    db.commit()
    db.refresh(item)
    return item


@app.delete("/api/admin/testimonials/{item_id}")
def admin_delete_testimonial(
    item_id: int,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(Testimonial).filter(Testimonial.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Testimonial not found.")
    db.delete(item)
    db.commit()
    return {"status": "deleted", "id": item_id}


# ==========================================
# Admin Quotations Endpoints (All Admins)
# ==========================================

def _serialize_quotation(row: Quotation) -> dict:
    try:
        items = json.loads(row.items_json or "[]")
    except json.JSONDecodeError:
        items = []
    try:
        history = json.loads(row.stage_history_json or "[]")
    except json.JSONDecodeError:
        history = []
    return {
        "id": row.id,
        "bill_number": row.bill_number,
        "quotation_date": row.quotation_date,
        "prepared_at": row.prepared_at,
        "status": row.status,
        "company_name": row.company_name,
        "company_phone": row.company_phone,
        "company_email": row.company_email,
        "company_address": row.company_address,
        "client_name": row.client_name,
        "client_phone": row.client_phone,
        "client_email": row.client_email,
        "client_address": row.client_address,
        "items": items,
        "stage_history": history,
        "grand_total": row.grand_total,
        "discount_type": row.discount_type or "none",
        "discount_value": float(row.discount_value or 0),
        "discount_label": row.discount_label or "",
        "actual_cost": row.actual_cost or 0,
        "extra_expenses": row.extra_expenses or 0,
        "expected_profit": (row.grand_total or 0) - ((row.actual_cost or 0) + (row.extra_expenses or 0)),
        "term_advance": row.term_advance,
        "term_delivery": row.term_delivery,
        "notes": row.notes,
        "created_by": row.created_by,
        "created_by_name": row.created_by_name or "",
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def _append_stage_event(row: Quotation, stage: str, username: str, note: str = "") -> None:
    try:
        history = json.loads(row.stage_history_json or "[]")
    except json.JSONDecodeError:
        history = []
    history.append(
        {
            "stage": stage,
            "updated_by": username,
            "updated_at": utc_now_iso(),
            "note": note.strip(),
        }
    )
    row.stage_history_json = json.dumps(history[-40:])


def _compute_next_bill_number(db: Session) -> str:
    from datetime import datetime, timezone
    year = datetime.now(timezone.utc).year
    prefix = f"CRV-{year}-"
    existing = db.query(Quotation.bill_number).all()
    max_seq = 0
    for (bill_no,) in existing:
        if bill_no and bill_no.startswith(prefix):
            tail = bill_no[len(prefix):]
            if tail.isdigit():
                max_seq = max(max_seq, int(tail))
    return f"{prefix}{max_seq + 1:04d}"


def _normalize_items_and_total(items, discount_type: str = "none", discount_value: float = 0.0):
    clean_items = []
    subtotal = 0.0
    for item in items:
        qty = float(item.quantity)
        rate = float(item.rate)
        amt = round(qty * rate, 2)
        subtotal += amt
        imgs = [u.strip() for u in (item.images or []) if u and u.strip()]
        primary = (item.image_url or "").strip()
        if not imgs and primary:
            imgs = [primary]
        elif imgs and not primary:
            primary = imgs[0]
        clean_items.append(
            {
                "product": item.product.strip(),
                "size": item.size.strip(),
                "quantity": qty,
                "rate": rate,
                "amount": amt,
                "image_url": primary,
                "images": imgs[:8],
            }
        )
    dtype = (discount_type or "none").strip().lower()
    dval = max(0.0, float(discount_value or 0.0))
    if dtype == "percent":
        disc_amt = round(subtotal * min(100.0, dval) / 100.0)
    elif dtype == "flat":
        disc_amt = round(min(subtotal, dval))
    else:
        disc_amt = 0
    grand_total = max(0, round(subtotal) - disc_amt)
    return clean_items, grand_total


def _can_track_quotation(user: AdminUser, row: Quotation) -> bool:
    if (user.role or "company_admin") == "super_admin":
        return True
    return (row.created_by or "").strip().lower() == (user.username or "").strip().lower()


@app.get("/api/admin/quotations/next-number")
def admin_next_quotation_number(auth=Depends(require_admin), db: Session = Depends(get_db)):
    return {"bill_number": _compute_next_bill_number(db)}


@app.get("/api/admin/quotations", response_model=List[QuotationOut])
def admin_list_quotations(
    tracker: bool = False,
    auth=Depends(require_admin),
    db: Session = Depends(get_db),
):
    _, user = auth
    query = db.query(Quotation)
    if tracker and (user.role or "company_admin") != "super_admin":
        from sqlalchemy import func
        query = query.filter(func.lower(Quotation.created_by) == user.username.strip().lower())
    rows = query.order_by(Quotation.id.desc()).all()
    return [_serialize_quotation(r) for r in rows]


@app.post("/api/admin/quotations", response_model=QuotationOut, status_code=201)
def admin_create_quotation(
    payload: QuotationCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    _, user = auth
    bill_no = payload.bill_number.strip().upper()
    if db.query(Quotation).filter(Quotation.bill_number == bill_no).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Bill number '{bill_no}' already exists.",
        )
    clean_items, grand_total = _normalize_items_and_total(
        payload.items, payload.discount_type, payload.discount_value
    )
    now_iso = utc_now_iso()
    row = Quotation(
        bill_number=bill_no,
        quotation_date=payload.quotation_date.strip(),
        prepared_at=payload.prepared_at.strip() or now_iso,
        status=payload.status,
        company_name=payload.company_name.strip(),
        company_phone=payload.company_phone.strip(),
        company_email=payload.company_email.strip(),
        company_address=payload.company_address.strip(),
        client_name=payload.client_name.strip(),
        client_phone=payload.client_phone.strip(),
        client_email=payload.client_email.strip(),
        client_address=payload.client_address.strip(),
        items_json=json.dumps(clean_items),
        stage_history_json=json.dumps(
            [
                {
                    "stage": payload.status,
                    "updated_by": user.username,
                    "updated_at": now_iso,
                    "note": "Quotation created",
                }
            ]
        ),
        grand_total=grand_total,
        discount_type=(payload.discount_type or "none").strip().lower(),
        discount_value=float(payload.discount_value or 0),
        discount_label=(payload.discount_label or "").strip(),
        actual_cost=int(payload.actual_cost or 0),
        extra_expenses=int(payload.extra_expenses or 0),
        term_advance=payload.term_advance.strip() or "50% advance before production begins.",
        term_delivery=payload.term_delivery.strip() or "50% after production, before delivery.",
        notes=payload.notes.strip(),
        created_by=user.username,
        created_by_name=payload.created_by_name.strip(),
        created_at=now_iso,
        updated_at=now_iso,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_quotation(row)


@app.put("/api/admin/quotations/{quotation_id}", response_model=QuotationOut)
def admin_update_quotation(
    quotation_id: int,
    payload: QuotationCreateUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    _, user = auth
    row = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Quotation not found.")
    bill_no = payload.bill_number.strip().upper()
    conflict = (
        db.query(Quotation)
        .filter(Quotation.bill_number == bill_no, Quotation.id != quotation_id)
        .first()
    )
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Bill number '{bill_no}' already exists.",
        )
    clean_items, grand_total = _normalize_items_and_total(
        payload.items, payload.discount_type, payload.discount_value
    )
    prev_status = row.status
    if payload.status != prev_status and not _can_track_quotation(user, row):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the admin who created this quotation or a super admin can update its progress.",
        )
    row.bill_number = bill_no
    row.quotation_date = payload.quotation_date.strip()
    row.prepared_at = payload.prepared_at.strip() or row.prepared_at
    row.status = payload.status
    row.company_name = payload.company_name.strip()
    row.company_phone = payload.company_phone.strip()
    row.company_email = payload.company_email.strip()
    row.company_address = payload.company_address.strip()
    row.client_name = payload.client_name.strip()
    row.client_phone = payload.client_phone.strip()
    row.client_email = payload.client_email.strip()
    row.client_address = payload.client_address.strip()
    row.items_json = json.dumps(clean_items)
    row.grand_total = grand_total
    row.discount_type = (payload.discount_type or "none").strip().lower()
    row.discount_value = float(payload.discount_value or 0)
    row.discount_label = (payload.discount_label or "").strip()
    row.actual_cost = int(payload.actual_cost or 0)
    row.extra_expenses = int(payload.extra_expenses or 0)
    row.term_advance = payload.term_advance.strip() or "50% advance before production begins."
    row.term_delivery = payload.term_delivery.strip() or "50% after production, before delivery."
    row.notes = payload.notes.strip()
    row.created_by_name = payload.created_by_name.strip()
    if payload.status != prev_status:
        _append_stage_event(row, payload.status, user.username, "Updated from quotation editor")
    row.updated_at = utc_now_iso()
    db.commit()
    db.refresh(row)
    return _serialize_quotation(row)


@app.patch("/api/admin/quotations/{quotation_id}/status", response_model=QuotationOut)
def admin_update_quotation_status(
    quotation_id: int,
    payload: QuotationStatusUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    _, user = auth
    row = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Quotation not found.")
    if not _can_track_quotation(user, row):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the admin who created this quotation or a super admin can track or update its progress.",
        )
    row.status = payload.status
    _append_stage_event(row, payload.status, user.username, payload.note)
    row.updated_at = utc_now_iso()
    db.commit()
    db.refresh(row)
    return _serialize_quotation(row)


@app.delete("/api/admin/quotations/{quotation_id}")
def admin_delete_quotation(
    quotation_id: int,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    row = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Quotation not found.")
    db.delete(row)
    db.commit()
    return {"status": "deleted", "id": quotation_id}


# ==========================================
# Admin Vendors Contacts (Super Admin ONLY!)
# ==========================================

@app.get("/api/admin/vendors", response_model=List[VendorOut])
def admin_list_vendors(auth=Depends(require_super_admin), db: Session = Depends(get_db)):
    return db.query(VendorContact).order_by(VendorContact.name.asc(), VendorContact.id.desc()).all()


@app.post("/api/admin/vendors", response_model=VendorOut, status_code=201)
def admin_create_vendor(
    payload: VendorCreateUpdate,
    auth=Depends(require_super_admin_csrf),
    db: Session = Depends(get_db),
):
    now = utc_now_iso()
    row = VendorContact(
        name=payload.name.strip(),
        provides=payload.provides.strip(),
        mobile_number=payload.mobile_number.strip(),
        moq=payload.moq.strip(),
        extra_details=payload.extra_details.strip(),
        created_at=now,
        updated_at=now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@app.put("/api/admin/vendors/{vendor_id}", response_model=VendorOut)
def admin_update_vendor(
    vendor_id: int,
    payload: VendorCreateUpdate,
    auth=Depends(require_super_admin_csrf),
    db: Session = Depends(get_db),
):
    row = db.query(VendorContact).filter(VendorContact.id == vendor_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Vendor not found.")
    row.name = payload.name.strip()
    row.provides = payload.provides.strip()
    row.mobile_number = payload.mobile_number.strip()
    row.moq = payload.moq.strip()
    row.extra_details = payload.extra_details.strip()
    row.updated_at = utc_now_iso()
    db.commit()
    db.refresh(row)
    return row


@app.delete("/api/admin/vendors/{vendor_id}")
def admin_delete_vendor(
    vendor_id: int,
    auth=Depends(require_super_admin_csrf),
    db: Session = Depends(get_db),
):
    row = db.query(VendorContact).filter(VendorContact.id == vendor_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Vendor not found.")
    db.delete(row)
    db.commit()
    return {"status": "deleted", "id": vendor_id}


# ==========================================
# Paper Bag Price Calculator (Server-Side Only!)
# ==========================================

@app.get("/api/admin/paper-bag-calculator/meta")
def admin_paper_bag_meta(buffer: float = 2.5, auth=Depends(require_admin)):
    return get_public_meta(buffer_per_bag=buffer)


@app.post("/api/admin/paper-bag-calculator/estimate")
def admin_paper_bag_estimate(
    payload: PaperBagEstimateRequest,
    auth=Depends(require_admin_csrf),
):
    return calculate_estimate(
        size=payload.size,
        qty=payload.qty,
        gold=payload.gold,
        color_print=payload.color_print,
        buffer_per_bag=payload.buffer_per_bag,
        unit=payload.unit,
        width=payload.width,
        height=payload.height,
        gusset=payload.gusset,
        selected_index=payload.selected_index,
    )


# ==========================================
# Cloth Bags Price Calculator (Server-Side Only!)
# ==========================================

def _get_cloth_markup(db: Session) -> float:
    row = db.query(CalculatorSettings).filter(CalculatorSettings.id == 1).first()
    if not row:
        return 0.0
    return float(row.cloth_markup_per_bag or 0.0)


@app.get("/api/admin/cloth-bag-calculator/meta")
def admin_cloth_bag_meta(buffer: float = 0.0, auth=Depends(require_admin), db: Session = Depends(get_db)):
    return get_cloth_meta(markup_per_bag=_get_cloth_markup(db), buffer_per_bag=buffer)


@app.post("/api/admin/cloth-bag-calculator/estimate")
def admin_cloth_bag_estimate(
    payload: ClothBagEstimateRequest,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    return calculate_cloth_estimate(
        size=payload.size,
        qty=payload.qty,
        variant_index=payload.variant_index,
        print_type=payload.print_type,
        sides=payload.sides,
        markup_per_bag=_get_cloth_markup(db),
        buffer_per_bag=payload.buffer_per_bag,
    )


@app.get("/api/admin/cloth-bag-calculator/settings")
def admin_get_cloth_settings(auth=Depends(require_super_admin), db: Session = Depends(get_db)):
    return {"markup_per_bag": _get_cloth_markup(db)}


@app.put("/api/admin/cloth-bag-calculator/settings")
def admin_update_cloth_settings(
    payload: ClothBagSettingsUpdate,
    auth=Depends(require_super_admin_csrf),
    db: Session = Depends(get_db),
):
    row = db.query(CalculatorSettings).filter(CalculatorSettings.id == 1).first()
    if not row:
        row = CalculatorSettings(id=1, cloth_markup_per_bag=0, updated_at=utc_now_iso())
        db.add(row)
    row.cloth_markup_per_bag = int(round(payload.markup_per_bag))
    row.updated_at = utc_now_iso()
    db.commit()
    return {"markup_per_bag": float(row.cloth_markup_per_bag)}


# ==========================================
# Expenses & Profit Dashboard (Role-Scoped!)
# ==========================================

_CONFIRMED_STAGES = {
    "advance_received",
    "in_manufacturing",
    "balance_received",
    "dispatched",
    "closed",
    "approved",
}


@app.get("/api/admin/finance/summary")
def admin_finance_summary(auth=Depends(require_admin), db: Session = Depends(get_db)):
    _, user = auth
    is_super = (user.role or "company_admin") == "super_admin"
    from sqlalchemy import func

    q_query = db.query(Quotation)
    e_query = db.query(ExpenseRecord)
    if not is_super:
        uname = user.username.strip().lower()
        q_query = q_query.filter(func.lower(Quotation.created_by) == uname)
        e_query = e_query.filter(func.lower(ExpenseRecord.created_by) == uname)

    quotes = q_query.order_by(Quotation.id.desc()).all()
    expenses = e_query.order_by(ExpenseRecord.expense_date.desc(), ExpenseRecord.id.desc()).all()

    total_quoted = sum(q.grand_total or 0 for q in quotes)
    confirmed_value = sum(q.grand_total or 0 for q in quotes if (q.status or "") in _CONFIRMED_STAGES)
    closed_value = sum(q.grand_total or 0 for q in quotes if (q.status or "") == "closed")
    total_actual_cost = sum((q.actual_cost or 0) + (q.extra_expenses or 0) for q in quotes)
    expected_profit = total_quoted - total_actual_cost
    total_expenses = sum(e.amount or 0 for e in expenses)
    net_profit = expected_profit - total_expenses

    stage_totals: dict[str, dict[str, int]] = {}
    for q in quotes:
        st = q.status or "draft"
        bucket = stage_totals.setdefault(st, {"count": 0, "quoted": 0, "cost": 0, "profit": 0})
        c = (q.actual_cost or 0) + (q.extra_expenses or 0)
        bucket["count"] += 1
        bucket["quoted"] += q.grand_total or 0
        bucket["cost"] += c
        bucket["profit"] += (q.grand_total or 0) - c

    category_totals: dict[str, int] = {}
    for e in expenses:
        category_totals[e.category] = category_totals.get(e.category, 0) + (e.amount or 0)

    return {
        "scope": "all" if is_super else "own",
        "quotations_count": len(quotes),
        "total_quoted": total_quoted,
        "confirmed_value": confirmed_value,
        "closed_value": closed_value,
        "total_actual_cost": total_actual_cost,
        "expected_profit": expected_profit,
        "total_expenses": total_expenses,
        "net_profit": net_profit,
        "stage_breakdown": stage_totals,
        "category_breakdown": category_totals,
        "quotations": [
            {
                "id": q.id,
                "bill_number": q.bill_number,
                "client_name": q.client_name,
                "quotation_date": q.quotation_date,
                "status": q.status,
                "created_by": q.created_by,
                "grand_total": q.grand_total or 0,
                "actual_cost": q.actual_cost or 0,
                "extra_expenses": q.extra_expenses or 0,
                "expected_profit": (q.grand_total or 0) - ((q.actual_cost or 0) + (q.extra_expenses or 0)),
            }
            for q in quotes
        ],
        "expenses": [ExpenseOut.model_validate(e).model_dump() for e in expenses],
    }


@app.get("/api/admin/expenses", response_model=List[ExpenseOut])
def admin_list_expenses(auth=Depends(require_admin), db: Session = Depends(get_db)):
    _, user = auth
    from sqlalchemy import func
    q = db.query(ExpenseRecord)
    if (user.role or "company_admin") != "super_admin":
        q = q.filter(func.lower(ExpenseRecord.created_by) == user.username.strip().lower())
    return q.order_by(ExpenseRecord.expense_date.desc(), ExpenseRecord.id.desc()).all()


@app.post("/api/admin/expenses", response_model=ExpenseOut, status_code=201)
def admin_create_expense(
    payload: ExpenseCreate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    _, user = auth
    row = ExpenseRecord(
        title=payload.title.strip(),
        category=payload.category.strip() or "Manufacturer",
        amount=int(payload.amount),
        expense_date=payload.expense_date.strip(),
        quotation_bill_no=payload.quotation_bill_no.strip().upper(),
        notes=payload.notes.strip(),
        created_by=user.username,
        created_at=utc_now_iso(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@app.delete("/api/admin/expenses/{expense_id}")
def admin_delete_expense(
    expense_id: int,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    _, user = auth
    row = db.query(ExpenseRecord).filter(ExpenseRecord.id == expense_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Expense not found.")
    is_super = (user.role or "company_admin") == "super_admin"
    if not is_super and (row.created_by or "").strip().lower() != user.username.strip().lower():
        raise HTTPException(status_code=403, detail="Only the creator or a super admin can delete this expense.")
    db.delete(row)
    db.commit()
    return {"status": "deleted", "id": expense_id}


# ==========================================
# Admin Enquiries Endpoints (Authenticated!)
# ==========================================

@app.get("/api/admin/enquiries", response_model=List[EnquiryOut])
def admin_list_enquiries(auth=Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(Enquiry).order_by(Enquiry.id.desc()).all()


@app.patch("/api/admin/enquiries/{enquiry_id}", response_model=EnquiryOut)
def admin_update_enquiry_status(
    enquiry_id: int,
    payload: EnquiryStatusUpdate,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(Enquiry).filter(Enquiry.id == enquiry_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Enquiry not found.")
    item.status = payload.status
    db.commit()
    db.refresh(item)
    return item


@app.delete("/api/admin/enquiries/{enquiry_id}")
def admin_delete_enquiry(
    enquiry_id: int,
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    item = db.query(Enquiry).filter(Enquiry.id == enquiry_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Enquiry not found.")
    db.delete(item)
    db.commit()
    return {"status": "deleted", "id": enquiry_id}


# ==========================================
# Admin Media Upload Endpoint
# ==========================================

@app.post("/api/admin/media/upload", status_code=201)
async def admin_upload_media(
    request: Request,
    file: UploadFile = File(...),
    auth=Depends(require_admin_csrf),
    db: Session = Depends(get_db),
):
    check_rate_limit(f"upload:{_client_ip(request)}", max_requests=30, window_seconds=300)
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    stored_name, original_name, mime_type, size_bytes = validate_and_save_image(
        raw, file.filename or "upload.png"
    )
    record = MediaFile(
        stored_name=stored_name,
        original_name=original_name,
        mime_type=mime_type,
        size_bytes=size_bytes,
        created_at=utc_now_iso(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return {
        "id": record.id,
        "url": f"/api/media/{stored_name}",
        "stored_name": stored_name,
        "original_name": original_name,
        "mime_type": mime_type,
        "size_bytes": size_bytes,
    }


@app.get("/api/admin/media")
def admin_list_media(auth=Depends(require_admin), db: Session = Depends(get_db)):
    files = db.query(MediaFile).order_by(MediaFile.id.desc()).all()
    return [
        {
            "id": f.id,
            "url": f"/api/media/{f.stored_name}",
            "stored_name": f.stored_name,
            "original_name": f.original_name,
            "mime_type": f.mime_type,
            "size_bytes": f.size_bytes,
            "created_at": f.created_at,
        }
        for f in files
    ]
