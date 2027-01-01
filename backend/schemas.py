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
    if v.startswith("#"):
        if re.match(r"^#[A-Za-z0-9_-]+$", v):
            return v
        raise ValueError("Invalid anchor link.")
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
ALLOWED_ADMIN_ROLES = {"super_admin", "company_admin"}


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
    role: str = Field(default="company_admin")

    @field_validator("username")
    @classmethod
    def clean_username(cls, v: str) -> str:
        s = v.strip().lower()
        if not USERNAME_RE.match(s):
            raise ValueError("Username must be a valid email or alphanumeric handle.")
        return s

    @field_validator("role")
    @classmethod
    def clean_role(cls, v: str) -> str:
        r = v.strip().lower()
        if r not in ALLOWED_ADMIN_ROLES:
            raise ValueError("Role must be super_admin or company_admin.")
        return r


class AdminRoleUpdateRequest(BaseModel):
    role: str

    @field_validator("role")
    @classmethod
    def clean_role(cls, v: str) -> str:
        r = v.strip().lower()
        if r not in ALLOWED_ADMIN_ROLES:
            raise ValueError("Role must be super_admin or company_admin.")
        return r


class AdminUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: str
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

    contact_email: str = Field(default="", max_length=150)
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


ALLOWED_QUOTATION_STATUSES = {
    "draft",
    "sent",
    "quotation_sent",
    "advance_received",
    "in_manufacturing",
    "balance_received",
    "dispatched",
    "closed",
    "approved",
    "rejected",
}


class QuotationStageEvent(BaseModel):
    stage: str
    updated_by: str
    updated_at: str
    note: str = ""


IMAGE_DATA_URL_RE = re.compile(
    r"^data:image/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$"
)


def validate_safe_image_or_data_url(value: str) -> str:
    v = (value or "").strip()
    if not v:
        return ""
    if v.lower().startswith("data:image/"):
        if len(v) > 200_000:
            raise ValueError("Product image is too large. Please pick a smaller image.")
        if not IMAGE_DATA_URL_RE.match(v):
            raise ValueError("Only JPEG, PNG, or WebP product images are supported.")
        return v
    return validate_safe_url(v, allow_empty=True)


class QuotationLineItem(BaseModel):
    product: str = Field(min_length=1, max_length=140)
    size: str = Field(default="", max_length=80)
    quantity: float = Field(gt=0, le=1_000_000)
    rate: float = Field(ge=0, le=100_000_000)
    amount: float = Field(default=0, ge=0)
    image_url: str = Field(default="", max_length=200_000)
    images: List[str] = Field(default_factory=list, max_length=8)

    @field_validator("image_url")
    @classmethod
    def check_image_url(cls, v: str) -> str:
        return validate_safe_image_or_data_url(v)

    @field_validator("images")
    @classmethod
    def check_images(cls, values: List[str]) -> List[str]:
        cleaned: List[str] = []
        for val in values[:8]:
            safe = validate_safe_image_or_data_url(val)
            if safe:
                cleaned.append(safe)
        return cleaned


ALLOWED_DISCOUNT_TYPES = {"none", "flat", "percent"}


class QuotationCreateUpdate(BaseModel):
    bill_number: str = Field(min_length=1, max_length=40)
    quotation_date: str = Field(min_length=4, max_length=20)
    prepared_at: str = Field(default="", max_length=60)
    status: str = Field(default="draft")

    company_name: str = Field(min_length=1, max_length=100)
    company_phone: str = Field(max_length=40)
    company_email: str = Field(default="", max_length=150)
    company_address: str = Field(default="", max_length=250)

    client_name: str = Field(default="", max_length=120)
    client_phone: str = Field(default="", max_length=40)
    client_email: str = Field(default="", max_length=150)
    client_address: str = Field(default="", max_length=250)

    items: List[QuotationLineItem] = Field(min_length=1, max_length=50)
    discount_type: str = Field(default="none", max_length=16)
    discount_value: float = Field(default=0, ge=0, le=100_000_000)
    discount_label: str = Field(default="", max_length=100)
    actual_cost: int = Field(default=0, ge=0, le=100_000_000)
    extra_expenses: int = Field(default=0, ge=0, le=100_000_000)

    term_advance: str = Field(default="50% advance before production begins.", max_length=240)
    term_delivery: str = Field(default="50% after production, before delivery.", max_length=240)
    notes: str = Field(default="", max_length=1000)
    created_by_name: str = Field(default="", max_length=120)

    @field_validator("discount_type")
    @classmethod
    def check_discount_type(cls, v: str) -> str:
        d = (v or "none").strip().lower()
        if d not in ALLOWED_DISCOUNT_TYPES:
            raise ValueError("Discount type must be none, flat, or percent.")
        return d

    @field_validator("status")
    @classmethod
    def check_q_status(cls, v: str) -> str:
        s = v.strip().lower()
        if s not in ALLOWED_QUOTATION_STATUSES:
            raise ValueError("Status must be draft, sent, approved, or rejected.")
        return s


class QuotationStatusUpdate(BaseModel):
    status: str
    note: str = Field(default="", max_length=240)

    @field_validator("status")
    @classmethod
    def check_q_status(cls, v: str) -> str:
        s = v.strip().lower()
        if s not in ALLOWED_QUOTATION_STATUSES:
            raise ValueError("Invalid quotation progress stage.")
        return s


class QuotationOut(BaseModel):
    id: int
    bill_number: str
    quotation_date: str
    prepared_at: str
    status: str
    company_name: str
    company_phone: str
    company_email: str
    company_address: str
    client_name: str
    client_phone: str
    client_email: str
    client_address: str
    items: List[QuotationLineItem]
    stage_history: List[QuotationStageEvent] = Field(default_factory=list)
    grand_total: int
    discount_type: str = "none"
    discount_value: float = 0
    discount_label: str = ""
    actual_cost: int = 0
    extra_expenses: int = 0
    expected_profit: int = 0
    term_advance: str
    term_delivery: str
    notes: str
    created_by: str
    created_by_name: str = ""
    created_at: str
    updated_at: str


class VendorCreateUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    provides: str = Field(min_length=1, max_length=200)
    mobile_number: str = Field(min_length=5, max_length=40)
    moq: str = Field(default="", max_length=80)
    extra_details: str = Field(default="", max_length=1500)


class VendorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    provides: str
    mobile_number: str
    moq: str
    extra_details: str
    created_at: str
    updated_at: str


class ExpenseCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    category: str = Field(default="Manufacturer", min_length=1, max_length=60)
    amount: int = Field(gt=0, le=100_000_000)
    expense_date: str = Field(min_length=4, max_length=20)
    quotation_bill_no: str = Field(default="", max_length=40)
    notes: str = Field(default="", max_length=800)


class ExpenseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: str
    amount: int
    expense_date: str
    quotation_bill_no: str
    notes: str
    created_by: str
    created_at: str


class ClothBagEstimateRequest(BaseModel):
    size: str = Field(min_length=1, max_length=60)
    qty: int = Field(default=50, ge=0, le=1_000_000)
    variant_index: int = Field(default=0, ge=0, le=20)
    print_type: str = Field(default="single")
    sides: int = Field(default=1, ge=0, le=2)
    buffer_per_bag: float = Field(default=0.0, ge=0, le=10)


class ClothBagSettingsUpdate(BaseModel):
    markup_per_bag: float = Field(ge=0, le=1000)


class PaperBagEstimateRequest(BaseModel):
    size: str = Field(min_length=1, max_length=60)
    qty: int = Field(default=500, ge=0, le=1_000_000)
    gold: bool = Field(default=False)
    color_print: bool = Field(default=True)
    buffer_per_bag: float = Field(default=2.5, ge=0, le=10)
    unit: str = Field(default="inch")
    width: Optional[float] = Field(default=None, ge=0, le=1000)
    height: Optional[float] = Field(default=None, ge=0, le=1000)
    gusset: Optional[float] = Field(default=None, ge=0, le=1000)
    selected_index: int = Field(default=0, ge=0, le=50)

    @field_validator("unit")
    @classmethod
    def check_unit(cls, v: str) -> str:
        u = v.strip().lower()
        return "cm" if u == "cm" else "inch"


class EnquiryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=7, max_length=40)
    email: EmailStr
    service: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=3000)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str) -> str:
        s = v.strip()
        digits = re.sub(r"\D", "", s)
        if len(digits) < 7 or len(digits) > 15:
            raise ValueError("Please enter a valid mobile number (7 to 15 digits).")
        return s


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
    phone: str = ""
    email: str
    service: str
    message: str
    status: str
    created_at: str
