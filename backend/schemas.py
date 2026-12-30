import re
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
ALLOWED_STATUSES = {"available", "reserved", "sold"}
ALLOWED_ENQUIRY_STATUSES = {"new", "contacted", "closed"}


def validate_safe_url(value: str, allow_empty: bool = True) -> str:
    v = value.strip()
    if not v:
        if allow_empty:
            return ""
        raise ValueError("URL cannot be empty.")
    lower = v.lower()
    if lower.startswith(("javascript:", "data:", "vbscript:", "file:")):
        raise ValueError("Unsupported URL scheme.")
    if v.startswith("/") or v.startswith("assets/"):
        if ".." in v:
            raise ValueError("Invalid relative path.")
        return v
    if lower.startswith(("https://", "http://")):
        return v
    raise ValueError("URL must be a relative asset path, /api/media path, or http(s) URL.")


def validate_hex_color(value: str) -> str:
    v = value.strip()
    if not HEX_COLOR_RE.match(v):
        raise ValueError("Color must be a 6-digit hex code like #6B442A.")
    return v.upper()


USERNAME_RE = re.compile(r"^[A-Za-z0-9@._+-]+$")


class AdminSetupRequest(BaseModel):
    username: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("username")
    @classmethod
    def clean_username(cls, v: str) -> str:
        s = v.strip().lower()
        if not USERNAME_RE.match(s):
            raise ValueError("Username may only contain letters, numbers, '@', '.', '_', '+', or '-'.")
        return s


class AdminLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class AdminUserCreateRequest(BaseModel):
    username: str = Field(min_length=3, max_length=120)
    # TODO(security): Enforce strong passwords (8+ chars, recommended 12+) and consider
    # leaked-password checks & MFA for production deployments.
    password: str = Field(min_length=8, max_length=128)

    @field_validator("username")
    @classmethod
    def clean_username(cls, v: str) -> str:
        s = v.strip().lower()
        if not USERNAME_RE.match(s):
            raise ValueError("Username must be a valid email or alphanumeric handle.")
        return s


class AdminUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    created_at: str
    is_current: bool = False


class ProcessStep(BaseModel):
    number: str = Field(min_length=1, max_length=10)
    title: str = Field(min_length=1, max_length=60)
    description: str = Field(min_length=1, max_length=220)


class SiteSettingsPayload(BaseModel):
    brand_name: str = Field(min_length=1, max_length=80)
    brand_tagline: str = Field(max_length=140)
    logo_light_url: str = Field(default="", max_length=500)
    logo_dark_url: str = Field(default="", max_length=500)
    accent_color: str = Field(default="#6B442A")
    accent_hover_color: str = Field(default="#8C5A37")
    light_bg_color: str = Field(default="#FAF6F0")
    dark_bg_color: str = Field(default="#16110E")

    hero_eyebrow: str = Field(max_length=120)
    hero_title_line1: str = Field(max_length=80)
    hero_title_line2: str = Field(max_length=80)
    hero_title_accent: str = Field(max_length=80)
    hero_description: str = Field(max_length=500)
    hero_cta_text: str = Field(max_length=60)
    hero_cta_link: str = Field(max_length=120)
    hero_secondary_cta_text: str = Field(max_length=60)
    hero_secondary_cta_link: str = Field(max_length=120)
    hero_image_url: str = Field(default="", max_length=500)
    hero_image_caption: str = Field(max_length=120)

    services_section_eyebrow: str = Field(max_length=100)
    services_section_title: str = Field(max_length=120)
    services_section_subtitle: str = Field(max_length=400)

    story_eyebrow: str = Field(max_length=100)
    story_title: str = Field(max_length=140)
    story_subtitle: str = Field(max_length=180)
    story_body_1: str = Field(max_length=1200)
    story_body_2: str = Field(max_length=1200)
    story_location: str = Field(max_length=120)
    story_image_url: str = Field(default="", max_length=500)
    story_stat_1_num: str = Field(max_length=24)
    story_stat_1_label: str = Field(max_length=60)
    story_stat_2_num: str = Field(max_length=24)
    story_stat_2_label: str = Field(max_length=60)
    story_stat_3_num: str = Field(max_length=24)
    story_stat_3_label: str = Field(max_length=60)

    numbers_section_eyebrow: str = Field(max_length=100)
    numbers_section_title: str = Field(max_length=120)
    numbers_section_subtitle: str = Field(max_length=400)

    process_eyebrow: str = Field(max_length=100)
    process_title: str = Field(max_length=120)
    process_subtitle: str = Field(max_length=400)
    process_steps: List[ProcessStep] = Field(default_factory=list, max_length=8)

    cta_eyebrow: str = Field(max_length=100)
    cta_title: str = Field(max_length=140)
    cta_description: str = Field(max_length=500)
    cta_button_text: str = Field(max_length=60)
    cta_image_url: str = Field(default="", max_length=500)

    contact_email: str = Field(max_length=150)
    contact_phone: str = Field(max_length=40)
    contact_whatsapp: str = Field(default="", max_length=40)
    contact_address: str = Field(max_length=250)
    social_instagram: str = Field(default="", max_length=250)
    footer_tagline: str = Field(max_length=250)

    @field_validator(
        "logo_light_url",
        "logo_dark_url",
        "hero_image_url",
        "story_image_url",
        "cta_image_url",
        "hero_cta_link",
        "hero_secondary_cta_link",
        "social_instagram",
    )
    @classmethod
    def check_urls(cls, v: str) -> str:
        return validate_safe_url(v, allow_empty=True)

    @field_validator("accent_color", "accent_hover_color", "light_bg_color", "dark_bg_color")
    @classmethod
    def check_colors(cls, v: str) -> str:
        return validate_hex_color(v)


class ServiceCreateUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    slug: Optional[str] = Field(default=None, max_length=120)
    category: str = Field(min_length=1, max_length=60)
    short_description: str = Field(default="", max_length=260)
    full_description: str = Field(default="", max_length=2000)
    image_url: str = Field(default="", max_length=500)
    cta_label: str = Field(default="Request Quote", max_length=50)
    cta_link: str = Field(default="/request-a-quote", max_length=160)
    display_order: int = Field(default=0, ge=0, le=9999)
    is_featured_on_home: bool = Field(default=False)
    is_wide_card: bool = Field(default=False)
    is_active: bool = Field(default=True)

    @field_validator("image_url", "cta_link")
    @classmethod
    def check_url(cls, v: str) -> str:
        return validate_safe_url(v, allow_empty=True)

    @field_validator("slug")
    @classmethod
    def check_slug(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        s = v.strip().lower()
        if not SLUG_RE.match(s):
            raise ValueError("Slug must contain lowercase letters, numbers, and hyphens only.")
        return s


class ServiceReorderRequest(BaseModel):
    ordered_ids: List[int] = Field(min_length=1, max_length=200)


class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    slug: str
    category: str
    short_description: str
    full_description: str
    image_url: str
    cta_label: str
    cta_link: str
    display_order: int
    is_featured_on_home: bool
    is_wide_card: bool
    is_active: bool


class PortfolioCreateUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=60)
    project_type: str = Field(default="", max_length=100)
    description: str = Field(default="", max_length=800)
    image_url: str = Field(default="", max_length=500)
    display_order: int = Field(default=0, ge=0, le=9999)
    is_active: bool = Field(default=True)

    @field_validator("image_url")
    @classmethod
    def check_url(cls, v: str) -> str:
        return validate_safe_url(v, allow_empty=True)


class PortfolioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: str
    project_type: str
    description: str
    image_url: str
    display_order: int
    is_active: bool


class FancyNumberCreateUpdate(BaseModel):
    number_display: str = Field(min_length=5, max_length=40)
    category: str = Field(min_length=1, max_length=40)
    price_label: str = Field(default="Enquire for price", max_length=60)
    status: str = Field(default="available")
    notes: str = Field(default="", max_length=200)
    is_featured: bool = Field(default=True)
    display_order: int = Field(default=0, ge=0, le=9999)

    @field_validator("status")
    @classmethod
    def check_status(cls, v: str) -> str:
        s = v.strip().lower()
        if s not in ALLOWED_STATUSES:
            raise ValueError("Status must be available, reserved, or sold.")
        return s


class FancyNumberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    number_display: str
    category: str
    price_label: str
    status: str
    notes: str
    is_featured: bool
    display_order: int


class TestimonialCreateUpdate(BaseModel):
    client_name: str = Field(min_length=1, max_length=100)
    company: str = Field(default="", max_length=120)
    product_name: str = Field(default="", max_length=120)
    quote: str = Field(min_length=1, max_length=1000)
    rating: int = Field(default=5, ge=1, le=5)
    image_url: str = Field(default="", max_length=500)
    is_featured_on_home: bool = Field(default=True)
    display_order: int = Field(default=0, ge=0, le=9999)
    is_active: bool = Field(default=True)

    @field_validator("image_url")
    @classmethod
    def check_url(cls, v: str) -> str:
        return validate_safe_url(v, allow_empty=True)


class TestimonialOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_name: str
    company: str
    product_name: str
    quote: str
    rating: int
    image_url: str
    is_featured_on_home: bool
    display_order: int
    is_active: bool


class EnquiryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    service: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=3000)


class EnquiryStatusUpdate(BaseModel):
    status: str

    @field_validator("status")
    @classmethod
    def check_status(cls, v: str) -> str:
        s = v.strip().lower()
        if s not in ALLOWED_ENQUIRY_STATUSES:
            raise ValueError("Status must be new, contacted, or closed.")
        return s


class EnquiryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    service: str
    message: str
    status: str
    created_at: str
