import json
import sqlite3
from pathlib import Path
from sqlalchemy.orm import Session
from models import AdminUser, FancyNumber, PortfolioItem, Quotation, ServiceItem, SiteSettings, Testimonial

DEFAULT_PROCESS_STEPS = [
    {
        "number": "01",
        "title": "Discover",
        "description": "Tell us about your brand, packaging needs, website goal, or the fancy number you want.",
    },
    {
        "number": "02",
        "title": "Design",
        "description": "We craft tailored visuals, bag mockups, tag concepts, or digital architecture around your identity.",
    },
    {
        "number": "03",
        "title": "Produce & Build",
        "description": "From printed paper and cloth bags to responsive websites and automations, we execute with care.",
    },
    {
        "number": "04",
        "title": "Deliver",
        "description": "Ready-to-use packaging, launched digital systems, or seamlessly transferred signature numbers.",
    },
]

DEFAULT_SERVICES = [
    {
        "title": "Paper Bags",
        "slug": "paper-bags",
        "category": "Packaging",
        "short_description": "Custom-printed kraft and luxury retail paper bags tailored to your brand identity.",
        "full_description": "Sturdy kraft, matte-laminated, and textured art paper bags crafted with custom sizes, handles, foil stamping, and sharp brand printing for boutiques, cafes, and retail stores.",
        "image_url": "assets/images/paper-bags.jpg",
        "cta_label": "Quote Paper Bags",
        "cta_link": "/request-a-quote?service=Paper+Bags",
        "display_order": 0,
        "is_featured_on_home": True,
        "is_wide_card": True,
        "is_active": True,
    },
    {
        "title": "Cloth Bags",
        "slug": "cloth-bags",
        "category": "Packaging",
        "short_description": "Reusable cotton, canvas, and non-woven tote bags designed to carry your brand further.",
        "full_description": "Eco-conscious cloth and canvas bags screen-printed or heat-pressed with crisp brand marks. Built for lasting everyday use so every customer becomes a walking ambassador.",
        "image_url": "assets/images/cloth-bags.jpg",
        "cta_label": "Quote Cloth Bags",
        "cta_link": "/request-a-quote?service=Cloth+Bags",
        "display_order": 1,
        "is_featured_on_home": True,
        "is_wide_card": False,
        "is_active": True,
    },
    {
        "title": "Custom Boxes & Packaging",
        "slug": "custom-boxes-packaging",
        "category": "Packaging",
        "short_description": "Rigid gift boxes, mailer cartons, and unboxing experiences crafted around your product.",
        "full_description": "From e-commerce mailer boxes to premium rigid gifting packaging, we design structural dielines, finishes, and protective inserts that elevate every unboxing moment.",
        "image_url": "assets/images/custom-boxes.jpg",
        "cta_label": "Quote Custom Boxes",
        "cta_link": "/request-a-quote?service=Custom+Boxes+%26+Packaging",
        "display_order": 2,
        "is_featured_on_home": True,
        "is_wide_card": False,
        "is_active": True,
    },
    {
        "title": "Courier Bags",
        "slug": "courier-bags",
        "category": "Packaging",
        "short_description": "Tamper-evident branded shipping mailers built for fast-growing online stores.",
        "full_description": "Durable poly and kraft courier bags printed with your logo and care messaging, giving D2C and wholesale brands a polished look from dispatch to doorstep.",
        "image_url": "assets/images/courier-bags.jpg",
        "cta_label": "Quote Courier Bags",
        "cta_link": "/request-a-quote?service=Courier+Bags",
        "display_order": 3,
        "is_featured_on_home": True,
        "is_wide_card": False,
        "is_active": True,
    },
    {
        "title": "Marketing Tags & NFC Cards",
        "slug": "marketing-tags-nfc",
        "category": "Branding & Print",
        "short_description": "Hang tags, product labels, thank-you cards, and tap-to-connect NFC business cards.",
        "full_description": "High-impact marketing tags, garment hang tags, stickers, packaging inserts, and smart NFC business cards that bridge physical packaging directly to your website, catalog, or WhatsApp.",
        "image_url": "assets/images/nfc-cards.jpg",
        "cta_label": "Quote Tags & NFC",
        "cta_link": "/request-a-quote?service=Marketing+Tags+%26+NFC+Cards",
        "display_order": 4,
        "is_featured_on_home": True,
        "is_wide_card": False,
        "is_active": True,
    },
    {
        "title": "Website Works & Automation",
        "slug": "website-works-automation",
        "category": "Digital & Automation",
        "short_description": "Modern websites, e-commerce storefronts, and smart workflow automation for businesses.",
        "full_description": "Fast, mobile-first websites, custom web apps, lead capture flows, WhatsApp notifications, and business process automation tailored to save hours and turn visitors into customers.",
        "image_url": "assets/images/website-automation.jpg",
        "cta_label": "Start a Web Project",
        "cta_link": "/request-a-quote?service=Website+Works+%26+Automation",
        "display_order": 5,
        "is_featured_on_home": True,
        "is_wide_card": False,
        "is_active": True,
    },
    {
        "title": "Fancy Mobile Numbers",
        "slug": "fancy-mobile-numbers",
        "category": "Fancy Numbers",
        "short_description": "Curated VIP, mirror, repeating, and lucky mobile numbers for brands and individuals.",
        "full_description": "Stand out on every call and business card with an unforgettable mobile number. Browse our handpicked VIP number collection and reserve yours directly.",
        "image_url": "assets/images/fancy-numbers.jpg",
        "cta_label": "Browse Numbers",
        "cta_link": "/fancy-numbers",
        "display_order": 6,
        "is_featured_on_home": False,
        "is_wide_card": False,
        "is_active": True,
    },
    {
        "title": "Brand Identity & Design",
        "slug": "brand-identity-design",
        "category": "Branding & Print",
        "short_description": "Logos, color palettes, typography systems, and collateral built for lasting recognition.",
        "full_description": "Complete visual identity systems from initial concept sketches to print-ready guidelines, ensuring your packaging, marketing tags, and website speak one confident language.",
        "image_url": "assets/images/quotation-image.jpg",
        "cta_label": "Quote Branding",
        "cta_link": "/request-a-quote?service=Brand+Identity+%26+Design",
        "display_order": 7,
        "is_featured_on_home": False,
        "is_wide_card": False,
        "is_active": True,
    },
]

DEFAULT_PORTFOLIO = [
    {
        "title": "Kraft Carry Series",
        "category": "Packaging",
        "project_type": "Paper Bags & Retail Identity",
        "description": "Custom twisted-handle paper bags crafted for a boutique storefront.",
        "image_url": "assets/images/paper-bags.jpg",
        "display_order": 0,
        "is_active": True,
    },
    {
        "title": "Everyday Tote Collection",
        "category": "Packaging",
        "project_type": "Printed Cloth Bags",
        "description": "Reusable organic cotton totes printed with minimalist monogram branding.",
        "image_url": "assets/images/cloth-bags.jpg",
        "display_order": 1,
        "is_active": True,
    },
    {
        "title": "Black Edition Unboxing",
        "category": "Branding",
        "project_type": "Rigid Boxes & Tags",
        "description": "Cohesive box packaging paired with matte marketing tags and tissue inserts.",
        "image_url": "assets/images/custom-boxes.jpg",
        "display_order": 2,
        "is_active": True,
    },
    {
        "title": "Smart Connect NFC",
        "category": "Digital",
        "project_type": "NFC Cards & Microsite",
        "description": "Tap-ready business cards linked directly to a custom mobile landing page and enquiry flow.",
        "image_url": "assets/images/nfc-cards.jpg",
        "display_order": 3,
        "is_active": True,
    },
]

DEFAULT_FANCY_NUMBERS = [
    {
        "number_display": "98470 00786",
        "category": "VIP",
        "price_label": "Enquire for price",
        "status": "available",
        "notes": "Triple-zero ending with iconic 786 finish.",
        "is_featured": True,
        "display_order": 0,
    },
    {
        "number_display": "94466 64466",
        "category": "Mirror",
        "price_label": "Enquire for price",
        "status": "available",
        "notes": "Clean symmetrical mirror rhythm, easy to remember.",
        "is_featured": True,
        "display_order": 1,
    },
    {
        "number_display": "98950 55500",
        "category": "Repeating",
        "price_label": "Enquire for price",
        "status": "available",
        "notes": "Bold triple-5 business hotline series.",
        "is_featured": True,
        "display_order": 2,
    },
    {
        "number_display": "99951 12233",
        "category": "Sequential",
        "price_label": "Enquire for price",
        "status": "reserved",
        "notes": "Paired double-digit climb ideal for customer desks.",
        "is_featured": True,
        "display_order": 3,
    },
]


DEFAULT_TESTIMONIALS = [
    {
        "client_name": "Arjun Nair",
        "company": "Bakehouse Studio",
        "product_name": "Custom Kraft Paper Bags",
        "quote": "Our kraft paper bags completely lifted the takeaway experience. Print quality and handle strength were spot-on, and customers keep complimenting the packaging.",
        "rating": 5,
        "image_url": "assets/images/paper-bags.jpg",
        "is_featured_on_home": True,
        "display_order": 0,
        "is_active": True,
    },
    {
        "client_name": "Fathima Shah",
        "company": "Loom & Clay Boutique",
        "product_name": "Cloth Bags & Marketing Tags",
        "quote": "Cratevia designed our cotton totes and matching hang tags with such warm attention to detail. Every piece arrived on time and felt genuinely boutique.",
        "rating": 5,
        "image_url": "assets/images/cloth-bags.jpg",
        "is_featured_on_home": True,
        "display_order": 1,
        "is_active": True,
    },
    {
        "client_name": "Rohan Menon",
        "company": "Menon Motors",
        "product_name": "Website & Fancy Mobile Number",
        "quote": "Got both our showroom website and a clean mirror VIP mobile number through Cratevia. Smooth process, transparent pricing, and super responsive on WhatsApp.",
        "rating": 5,
        "image_url": "assets/images/website-automation.jpg",
        "is_featured_on_home": True,
        "display_order": 2,
        "is_active": True,
    },
]


def seed_admin_from_sqlite_if_empty(db: Session, seed_sqlite_path: Path) -> None:
    """When booting against a fresh Postgres DB, preserve existing hashed admin accounts."""
    if db.query(AdminUser).count() > 0:
        return
    if not seed_sqlite_path.exists():
        return
    try:
        con = sqlite3.connect(str(seed_sqlite_path))
        try:
            rows = con.execute(
                "SELECT username, password_hash, role, created_at FROM admin_users ORDER BY id ASC"
            ).fetchall()
        finally:
            con.close()
        for username, password_hash, role, created_at in rows:
            db.add(
                AdminUser(
                    username=username,
                    password_hash=password_hash,
                    role=role or "company_admin",
                    created_at=created_at or "",
                )
            )
        if rows:
            db.commit()
    except Exception:
        db.rollback()


def seed_quotations_from_sqlite_if_empty(db: Session, seed_sqlite_path: Path) -> None:
    """When booting against a fresh Postgres DB, carry over seeded quotations idempotently."""
    if db.query(Quotation).count() > 0:
        return
    if not seed_sqlite_path.exists():
        return
    try:
        con = sqlite3.connect(str(seed_sqlite_path))
        con.row_factory = sqlite3.Row
        try:
            rows = con.execute("SELECT * FROM quotations ORDER BY id ASC").fetchall()
        finally:
            con.close()
        for r in rows:
            d = dict(r)
            if db.query(Quotation).filter(Quotation.bill_number == d["bill_number"]).first():
                continue
            db.add(
                Quotation(
                    bill_number=d["bill_number"],
                    quotation_date=d["quotation_date"],
                    prepared_at=d["prepared_at"],
                    status=d["status"],
                    company_name=d["company_name"],
                    company_phone=d["company_phone"],
                    company_email=d.get("company_email", ""),
                    company_address=d.get("company_address", ""),
                    client_name=d.get("client_name", ""),
                    client_phone=d.get("client_phone", ""),
                    client_email=d.get("client_email", ""),
                    client_address=d.get("client_address", ""),
                    items_json=d.get("items_json", "[]"),
                    stage_history_json=d.get("stage_history_json", "[]"),
                    grand_total=d.get("grand_total", 0),
                    discount_type=d.get("discount_type", "none"),
                    discount_value=float(d.get("discount_value", 0) or 0),
                    discount_label=d.get("discount_label", ""),
                    actual_cost=d.get("actual_cost", 0),
                    extra_expenses=d.get("extra_expenses", 0),
                    term_advance=d.get("term_advance", "50% advance before production begins."),
                    term_delivery=d.get("term_delivery", "50% after production, before delivery."),
                    notes=d.get("notes", ""),
                    created_by=d.get("created_by", ""),
                    created_by_name=d.get("created_by_name", ""),
                    created_at=d.get("created_at", ""),
                    updated_at=d.get("updated_at", ""),
                )
            )
        if rows:
            db.commit()
    except Exception:
        db.rollback()


def seed_database(db: Session) -> None:
    if not db.query(SiteSettings).filter(SiteSettings.id == 1).first():
        settings = SiteSettings(
            id=1,
            brand_name="CRATEVIA",
            brand_tagline="PACKAGING / MARKETING TAGS / WEB / FANCY NUMBERS",
            logo_light_url="",
            logo_dark_url="",
            accent_color="#6B442A",
            accent_hover_color="#8C5A37",
            light_bg_color="#FAF6F0",
            dark_bg_color="#16110E",
            hero_eyebrow="DESIGN, PACKAGING & DIGITAL STUDIO",
            hero_title_line1="CRAFTED TO",
            hero_title_line2="MAKE BRANDS",
            hero_title_accent="MEMORABLE.",
            hero_description=(
                "We build distinctive paper bags, cloth bags, marketing tags, modern websites, "
                "smart automations, and curated fancy mobile numbers."
            ),
            hero_cta_text="Explore Our Services",
            hero_cta_link="#services",
            hero_secondary_cta_text="Request a Quote",
            hero_secondary_cta_link="/request-a-quote",
            hero_image_url="assets/images/hero-packaging.jpg",
            hero_image_caption="01 / Packaging, Print & Digital Collection",
            services_section_eyebrow="01 / OUR SERVICES",
            services_section_title="Made for your brand.",
            services_section_subtitle=(
                "From custom paper & cloth bags to marketing tags, websites, and automation — "
                "explore our featured services managed live from the studio."
            ),
            story_eyebrow="02 / OUR STORY",
            story_title="Crafted with care. Designed for modern brands.",
            story_subtitle="Your creative partner for physical packaging, digital growth, and standout identity.",
            story_body_1=(
                "Born in Kozhikode, Kerala, Cratevia started with a simple belief: every touchpoint "
                "a customer experiences should feel intentional. Today we specialize in designing and "
                "delivering custom packaging — especially paper bags, cloth bags, boxes, and courier "
                "mailers — alongside sharp marketing tags and NFC cards."
            ),
            story_body_2=(
                "Beyond print and packaging, we help businesses scale online with modern website works, "
                "workflow automation, and curated fancy mobile numbers that make your brand effortless "
                "to remember on every shelf, screen, and call."
            ),
            story_location="Kozhikode, Kerala, India",
            story_image_url="assets/images/packaging-detail.jpg",
            story_stat_1_num="01",
            story_stat_1_label="Paper & Cloth Bags",
            story_stat_2_num="02",
            story_stat_2_label="Web & Automation",
            story_stat_3_num="03",
            story_stat_3_label="Fancy Mobile Numbers",
            numbers_section_eyebrow="03 / FANCY MOBILE NUMBERS",
            numbers_section_title="Numbers people remember.",
            numbers_section_subtitle=(
                "Handpicked VIP, mirror, repeating, and lucky mobile numbers for founders, "
                "showrooms, and growing brands."
            ),
            process_eyebrow="04 / HOW WE WORK",
            process_title="From idea to impact.",
            process_subtitle="Four simple steps to bring your packaging, website, or number request to life.",
            process_steps_json=json.dumps(DEFAULT_PROCESS_STEPS),
            cta_eyebrow="05 / LET'S COLLABORATE",
            cta_title="Have a brand idea? Let's build it.",
            cta_description=(
                "Reach out for custom paper or cloth bag orders, marketing tags, website works, "
                "automation setups, or fancy mobile numbers."
            ),
            cta_button_text="Request a Quotation",
            cta_image_url="assets/images/quotation-image.jpg",
            contact_email="",
            contact_phone="+91 9947002288",
            contact_whatsapp="919947002288",
            contact_address="Kozhikode (Calicut), Kerala, India",
            social_instagram="",
            footer_tagline=(
                "Creative studio crafting paper bags, cloth bags, marketing tags, "
                "websites, automation, and fancy mobile numbers."
            ),
        )
        db.add(settings)

    if db.query(ServiceItem).count() == 0:
        for item in DEFAULT_SERVICES:
            db.add(ServiceItem(**item))

    if db.query(PortfolioItem).count() == 0:
        for item in DEFAULT_PORTFOLIO:
            db.add(PortfolioItem(**item))

    if db.query(FancyNumber).count() == 0:
        for item in DEFAULT_FANCY_NUMBERS:
            db.add(FancyNumber(**item))

    if db.query(Testimonial).count() == 0:
        for item in DEFAULT_TESTIMONIALS:
            db.add(Testimonial(**item))

    db.commit()
