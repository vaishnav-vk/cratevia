from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, Float, ForeignKey, Integer, String, Text
from database import Base


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class AdminUser(Base):
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(120), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(24), nullable=False, default="company_admin")
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class AdminSession(Base):
    __tablename__ = "admin_sessions"

    id = Column(Integer, primary_key=True, index=True)
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    csrf_token = Column(String(96), nullable=False)
    user_id = Column(Integer, ForeignKey("admin_users.id", ondelete="CASCADE"), nullable=False)
    expires_at = Column(String(40), nullable=False)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class SiteSettings(Base):
    __tablename__ = "site_settings"

    id = Column(Integer, primary_key=True, default=1)
    # Brand & Theme
    brand_name = Column(String(80), nullable=False, default="CRATEVIA")
    brand_tagline = Column(String(140), nullable=False, default="PACKAGING / DIGITAL / FANCY NUMBERS")
    logo_light_url = Column(String(500), nullable=False, default="")
    logo_dark_url = Column(String(500), nullable=False, default="")
    accent_color = Column(String(7), nullable=False, default="#6B442A")
    accent_hover_color = Column(String(7), nullable=False, default="#8C5A37")
    light_bg_color = Column(String(7), nullable=False, default="#FAF6F0")
    dark_bg_color = Column(String(7), nullable=False, default="#16110E")

    # Hero Section
    hero_eyebrow = Column(String(120), nullable=False, default="KOZHIKODE, KERALA · DESIGN & COMMERCE STUDIO")
    hero_title_line1 = Column(String(80), nullable=False, default="CRAFTED TO")
    hero_title_line2 = Column(String(80), nullable=False, default="MAKE BRANDS")
    hero_title_accent = Column(String(80), nullable=False, default="UNFORGETTABLE.")
    hero_description = Column(Text, nullable=False, default="")
    hero_cta_text = Column(String(60), nullable=False, default="Explore Our Services")
    hero_cta_link = Column(String(120), nullable=False, default="/services")
    hero_secondary_cta_text = Column(String(60), nullable=False, default="Request a Quote")
    hero_secondary_cta_link = Column(String(120), nullable=False, default="/request-a-quote")
    hero_image_url = Column(String(500), nullable=False, default="assets/images/hero-packaging.jpg")
    hero_image_caption = Column(String(120), nullable=False, default="01 / Packaging, Print & Digital Studio")

    # Featured Services Section Heading (Home)
    services_section_eyebrow = Column(String(100), nullable=False, default="01 / OUR SERVICES")
    services_section_title = Column(String(120), nullable=False, default="Made for your brand.")
    services_section_subtitle = Column(Text, nullable=False, default="")

    # Story / About Section
    story_eyebrow = Column(String(100), nullable=False, default="02 / OUR STORY")
    story_title = Column(String(140), nullable=False, default="Rooted in Kozhikode. Built for modern brands.")
    story_subtitle = Column(String(180), nullable=False, default="Designing, packaging, web engineering & signature numbers.")
    story_body_1 = Column(Text, nullable=False, default="")
    story_body_2 = Column(Text, nullable=False, default="")
    story_location = Column(String(120), nullable=False, default="Kozhikode, Kerala, India")
    story_image_url = Column(String(500), nullable=False, default="assets/images/packaging-detail.jpg")
    story_stat_1_num = Column(String(24), nullable=False, default="01")
    story_stat_1_label = Column(String(60), nullable=False, default="Paper & Cloth Bags")
    story_stat_2_num = Column(String(24), nullable=False, default="02")
    story_stat_2_label = Column(String(60), nullable=False, default="Web & Automation")
    story_stat_3_num = Column(String(24), nullable=False, default="03")
    story_stat_3_label = Column(String(60), nullable=False, default="Fancy Mobile Numbers")

    # Fancy Numbers Spotlight Heading
    numbers_section_eyebrow = Column(String(100), nullable=False, default="03 / FANCY NUMBERS")
    numbers_section_title = Column(String(120), nullable=False, default="Memorable numbers that stand out.")
    numbers_section_subtitle = Column(Text, nullable=False, default="")

    # Process Section
    process_eyebrow = Column(String(100), nullable=False, default="04 / HOW WE WORK")
    process_title = Column(String(120), nullable=False, default="From idea to impact.")
    process_subtitle = Column(Text, nullable=False, default="")
    process_steps_json = Column(Text, nullable=False, default="[]")

    # Bottom CTA Section
    cta_eyebrow = Column(String(100), nullable=False, default="05 / LET'S COLLABORATE")
    cta_title = Column(String(140), nullable=False, default="Ready to elevate your brand?")
    cta_description = Column(Text, nullable=False, default="")
    cta_button_text = Column(String(60), nullable=False, default="Request a Quotation")
    cta_image_url = Column(String(500), nullable=False, default="assets/images/quotation-image.jpg")

    # Contact & Footer
    contact_email = Column(String(150), nullable=False, default="")
    contact_phone = Column(String(40), nullable=False, default="+91 90000 00000")
    contact_whatsapp = Column(String(40), nullable=False, default="")
    contact_address = Column(String(250), nullable=False, default="Kozhikode (Calicut), Kerala, India")
    social_instagram = Column(String(250), nullable=False, default="")
    footer_tagline = Column(String(250), nullable=False, default="")

    updated_at = Column(String(40), nullable=False, default=utc_now_iso)


class ServiceItem(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(120), nullable=False)
    slug = Column(String(120), unique=True, nullable=False, index=True)
    category = Column(String(60), nullable=False, default="Packaging")
    short_description = Column(String(260), nullable=False, default="")
    full_description = Column(Text, nullable=False, default="")
    image_url = Column(String(500), nullable=False, default="")
    cta_label = Column(String(50), nullable=False, default="Request Quote")
    cta_link = Column(String(160), nullable=False, default="/request-a-quote")
    display_order = Column(Integer, nullable=False, default=0, index=True)
    is_featured_on_home = Column(Boolean, nullable=False, default=False)
    is_wide_card = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)
    updated_at = Column(String(40), nullable=False, default=utc_now_iso)


class PortfolioItem(Base):
    __tablename__ = "portfolio_items"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(120), nullable=False)
    category = Column(String(60), nullable=False, default="Packaging")
    project_type = Column(String(100), nullable=False, default="")
    description = Column(Text, nullable=False, default="")
    image_url = Column(String(500), nullable=False, default="")
    display_order = Column(Integer, nullable=False, default=0, index=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class FancyNumber(Base):
    __tablename__ = "fancy_numbers"

    id = Column(Integer, primary_key=True, index=True)
    number_display = Column(String(40), nullable=False, index=True)
    category = Column(String(40), nullable=False, default="VIP")
    price_label = Column(String(60), nullable=False, default="Enquire for price")
    status = Column(String(20), nullable=False, default="available")
    notes = Column(String(200), nullable=False, default="")
    is_featured = Column(Boolean, nullable=False, default=True)
    display_order = Column(Integer, nullable=False, default=0, index=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class Enquiry(Base):
    __tablename__ = "enquiries"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    phone = Column(String(40), nullable=False, default="")
    email = Column(String(150), nullable=False)
    service = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String(30), nullable=False, default="new")
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class Testimonial(Base):
    __tablename__ = "testimonials"

    id = Column(Integer, primary_key=True, index=True)
    client_name = Column(String(100), nullable=False)
    company = Column(String(120), nullable=False, default="")
    product_name = Column(String(120), nullable=False, default="")
    quote = Column(Text, nullable=False)
    rating = Column(Integer, nullable=False, default=5)
    image_url = Column(String(500), nullable=False, default="")
    is_featured_on_home = Column(Boolean, nullable=False, default=True)
    display_order = Column(Integer, nullable=False, default=0, index=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class Quotation(Base):
    __tablename__ = "quotations"

    id = Column(Integer, primary_key=True, index=True)
    bill_number = Column(String(40), unique=True, nullable=False, index=True)
    quotation_date = Column(String(20), nullable=False)
    prepared_at = Column(String(60), nullable=False)
    status = Column(String(24), nullable=False, default="draft")

    company_name = Column(String(100), nullable=False, default="CRATEVIA")
    company_phone = Column(String(40), nullable=False, default="+91 9947002288")
    company_email = Column(String(150), nullable=False, default="")
    company_address = Column(String(250), nullable=False, default="Kozhikode (Calicut), Kerala, India")

    client_name = Column(String(120), nullable=False, default="")
    client_phone = Column(String(40), nullable=False, default="")
    client_email = Column(String(150), nullable=False, default="")
    client_address = Column(String(250), nullable=False, default="")

    items_json = Column(Text, nullable=False, default="[]")
    stage_history_json = Column(Text, nullable=False, default="[]")
    grand_total = Column(Integer, nullable=False, default=0)
    discount_type = Column(String(16), nullable=False, default="none")
    discount_value = Column(Float, nullable=False, default=0.0)
    discount_label = Column(String(100), nullable=False, default="")
    actual_cost = Column(Integer, nullable=False, default=0)
    extra_expenses = Column(Integer, nullable=False, default=0)

    term_advance = Column(String(240), nullable=False, default="50% advance before production begins.")
    term_delivery = Column(String(240), nullable=False, default="50% after production, before delivery.")
    notes = Column(Text, nullable=False, default="")

    created_by = Column(String(120), nullable=False, default="")
    created_by_name = Column(String(120), nullable=False, default="")
    created_at = Column(String(40), nullable=False, default=utc_now_iso)
    updated_at = Column(String(40), nullable=False, default=utc_now_iso)


class CalculatorSettings(Base):
    __tablename__ = "calculator_settings"

    id = Column(Integer, primary_key=True, default=1)
    cloth_markup_per_bag = Column(Integer, nullable=False, default=0)
    updated_at = Column(String(40), nullable=False, default=utc_now_iso)


class ExpenseRecord(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(160), nullable=False)
    category = Column(String(60), nullable=False, default="Manufacturer")
    amount = Column(Integer, nullable=False, default=0)
    expense_date = Column(String(20), nullable=False)
    quotation_bill_no = Column(String(40), nullable=False, default="")
    notes = Column(Text, nullable=False, default="")
    created_by = Column(String(120), nullable=False, default="")
    created_at = Column(String(40), nullable=False, default=utc_now_iso)


class VendorContact(Base):
    __tablename__ = "vendor_contacts"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    provides = Column(String(200), nullable=False)
    mobile_number = Column(String(40), nullable=False)
    moq = Column(String(80), nullable=False, default="")
    extra_details = Column(Text, nullable=False, default="")
    created_at = Column(String(40), nullable=False, default=utc_now_iso)
    updated_at = Column(String(40), nullable=False, default=utc_now_iso)


class MediaFile(Base):
    __tablename__ = "media_files"

    id = Column(Integer, primary_key=True, index=True)
    stored_name = Column(String(120), unique=True, nullable=False, index=True)
    original_name = Column(String(200), nullable=False)
    mime_type = Column(String(60), nullable=False)
    size_bytes = Column(Integer, nullable=False)
    created_at = Column(String(40), nullable=False, default=utc_now_iso)
