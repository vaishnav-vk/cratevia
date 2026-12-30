export interface ProcessStep {
  number: string;
  title: string;
  description: string;
}

export interface SiteSettings {
  brand_name: string;
  brand_tagline: string;
  logo_light_url: string;
  logo_dark_url: string;
  accent_color: string;
  accent_hover_color: string;
  light_bg_color: string;
  dark_bg_color: string;

  hero_eyebrow: string;
  hero_title_line1: string;
  hero_title_line2: string;
  hero_title_accent: string;
  hero_description: string;
  hero_cta_text: string;
  hero_cta_link: string;
  hero_secondary_cta_text: string;
  hero_secondary_cta_link: string;
  hero_image_url: string;
  hero_image_caption: string;

  services_section_eyebrow: string;
  services_section_title: string;
  services_section_subtitle: string;

  story_eyebrow: string;
  story_title: string;
  story_subtitle: string;
  story_body_1: string;
  story_body_2: string;
  story_location: string;
  story_image_url: string;
  story_stat_1_num: string;
  story_stat_1_label: string;
  story_stat_2_num: string;
  story_stat_2_label: string;
  story_stat_3_num: string;
  story_stat_3_label: string;

  numbers_section_eyebrow: string;
  numbers_section_title: string;
  numbers_section_subtitle: string;

  process_eyebrow: string;
  process_title: string;
  process_subtitle: string;
  process_steps: ProcessStep[];

  cta_eyebrow: string;
  cta_title: string;
  cta_description: string;
  cta_button_text: string;
  cta_image_url: string;

  contact_email: string;
  contact_phone: string;
  contact_whatsapp: string;
  contact_address: string;
  social_instagram: string;
  footer_tagline: string;
  updated_at?: string;
}

export interface ServiceItem {
  id: number;
  title: string;
  slug: string;
  category: string;
  short_description: string;
  full_description: string;
  image_url: string;
  cta_label: string;
  cta_link: string;
  display_order: number;
  is_featured_on_home: boolean;
  is_wide_card: boolean;
  is_active: boolean;
}

export type ServicePayload = Omit<ServiceItem, 'id' | 'slug'> & { slug?: string | null };

export interface PortfolioItem {
  id: number;
  title: string;
  category: string;
  project_type: string;
  description: string;
  image_url: string;
  display_order: number;
  is_active: boolean;
}

export type PortfolioPayload = Omit<PortfolioItem, 'id'>;

export interface FancyNumber {
  id: number;
  number_display: string;
  category: string;
  price_label: string;
  status: 'available' | 'reserved' | 'sold';
  notes: string;
  is_featured: boolean;
  display_order: number;
}

export type FancyNumberPayload = Omit<FancyNumber, 'id'>;

export interface EnquiryItem {
  id: number;
  name: string;
  email: string;
  service: string;
  message: string;
  status: 'new' | 'contacted' | 'closed';
  created_at: string;
}

export interface MediaFileItem {
  id: number;
  url: string;
  stored_name: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at?: string;
}

export interface LiveFancyNumber {
  mobile_number: string;
  number_display: string;
  price: number;
  price_label: string;
  category: string;
  tags: string[];
  patterns: string[];
  vip_score: number;
  digit_sum: number;
  total_sum: number;
}

export interface LiveNumbersResponse {
  status: 'idle' | 'ok' | 'missing_token' | 'unauthorized' | 'upstream_error';
  stale: boolean;
  cooldown: boolean;
  message: string | null;
  currency: string;
  count: number;
  last_synced_at: string | null;
  numbers: LiveFancyNumber[];
}

export interface TestimonialItem {
  id: number;
  client_name: string;
  company: string;
  product_name: string;
  quote: string;
  rating: number;
  image_url: string;
  is_featured_on_home: boolean;
  display_order: number;
  is_active: boolean;
}

export type TestimonialPayload = Omit<TestimonialItem, 'id'>;

export interface PublicSiteData {
  settings: SiteSettings;
  home_services: ServiceItem[];
  services: ServiceItem[];
  portfolio: PortfolioItem[];
  fancy_numbers: FancyNumber[];
  testimonials: TestimonialItem[];
}

export interface AdminStatus {
  has_admin: boolean;
  authenticated: boolean;
  username?: string;
  csrf_token?: string;
}

export interface AdminUserItem {
  id: number;
  username: string;
  created_at: string;
  is_current: boolean;
}
