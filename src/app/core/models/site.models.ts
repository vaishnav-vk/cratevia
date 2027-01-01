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
  phone: string;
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

export type AdminRole = 'super_admin' | 'company_admin';

export interface AdminStatus {
  has_admin: boolean;
  authenticated: boolean;
  username?: string;
  role?: AdminRole;
  csrf_token?: string;
}

export type QuotationStatus =
  | 'draft'
  | 'sent'
  | 'quotation_sent'
  | 'advance_received'
  | 'in_manufacturing'
  | 'balance_received'
  | 'dispatched'
  | 'closed'
  | 'approved'
  | 'rejected';

export interface QuotationStageEvent {
  stage: QuotationStatus;
  updated_by: string;
  updated_at: string;
  note: string;
}

export interface QuotationStageMeta {
  key: QuotationStatus;
  step: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const QUOTATION_STAGES: QuotationStageMeta[] = [
  {
    key: 'quotation_sent',
    step: 1,
    label: 'Quotation Sent',
    shortLabel: 'Sent',
    description: 'E-quotation shared with the customer.',
  },
  {
    key: 'advance_received',
    step: 2,
    label: '50% Advance Received',
    shortLabel: 'Advance Paid',
    description: 'First 50% advance payment confirmed.',
  },
  {
    key: 'in_manufacturing',
    step: 3,
    label: 'At Manufacturer',
    shortLabel: 'Processing',
    description: 'Sent to manufacturer for production.',
  },
  {
    key: 'balance_received',
    step: 4,
    label: 'Balance 50% Received',
    shortLabel: 'Balance Paid',
    description: 'Production complete & remaining 50% paid.',
  },
  {
    key: 'dispatched',
    step: 5,
    label: 'Dispatched',
    shortLabel: 'Dispatched',
    description: 'Product shipped out for delivery.',
  },
  {
    key: 'closed',
    step: 6,
    label: 'Delivered & Closed',
    shortLabel: 'Closed',
    description: 'Delivery completed — order closed.',
  },
];

export interface QuotationLineItem {
  product: string;
  size: string;
  quantity: number;
  rate: number;
  amount: number;
  image_url?: string;
  images?: string[];
}

export type QuotationDiscountType = 'none' | 'flat' | 'percent';

export interface QuotationRecord {
  id: number;
  bill_number: string;
  quotation_date: string;
  prepared_at: string;
  status: QuotationStatus;
  company_name: string;
  company_phone: string;
  company_email: string;
  company_address: string;
  client_name: string;
  client_phone: string;
  client_email: string;
  client_address: string;
  items: QuotationLineItem[];
  stage_history: QuotationStageEvent[];
  grand_total: number;
  discount_type?: QuotationDiscountType;
  discount_value?: number;
  discount_label?: string;
  actual_cost: number;
  extra_expenses: number;
  expected_profit: number;
  term_advance: string;
  term_delivery: string;
  notes: string;
  created_by: string;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
}

export type QuotationPayload = Omit<
  QuotationRecord,
  'id' | 'grand_total' | 'expected_profit' | 'stage_history' | 'created_by' | 'created_at' | 'updated_at'
>;

export interface VendorContact {
  id: number;
  name: string;
  provides: string;
  mobile_number: string;
  moq: string;
  extra_details: string;
  created_at: string;
  updated_at: string;
}

export type VendorPayload = Omit<VendorContact, 'id' | 'created_at' | 'updated_at'>;

export interface PaperBagPriceListRow {
  size: string;
  type: string;
  selling_price: number;
  min_qty: number;
  screen_charge: number;
  gold_printed: boolean;
}

export interface PaperBagMeta {
  sizes: string[];
  custom_size_label: string;
  preset_quantities: number[];
  min_qty: number;
  block_charge: number;
  default_buffer: number;
  buffer_per_bag: number;
  price_list: PaperBagPriceListRow[];
}

export interface PaperBagEstimateOption {
  index: number;
  type: string;
  selling_price: number;
  bags_subtotal: number;
  screen_charge: number;
  gold_block: number;
  gold_printed: boolean;
  min_qty: number;
  total: number;
}

export interface PaperBagEstimateRequest {
  size: string;
  qty: number;
  gold: boolean;
  color_print: boolean;
  buffer_per_bag: number;
  unit: 'inch' | 'cm';
  width: number | null;
  height: number | null;
  gusset: number | null;
  selected_index: number;
}

export interface PaperBagEstimateResponse {
  size: string;
  size_label: string;
  is_custom: boolean;
  is_approximate: boolean;
  qty: number;
  min_qty: number;
  ok_qty: boolean;
  sized: boolean;
  gold: boolean;
  color_print: boolean;
  buffer_per_bag: number;
  block_charge_value: number;
  options: PaperBagEstimateOption[];
  selected: PaperBagEstimateOption | null;
  quote_text: string;
}

export interface ClothBagPriceListRow {
  id: string;
  group: string;
  size: string;
  variant: string;
  selling_price: number;
  single_colour_per_side: number;
  multi_colour_per_side: number;
  min_qty: number;
}

export interface ClothBagMeta {
  sizes: string[];
  preset_quantities: number[];
  min_qty: number;
  board_charge: number;
  courier_note: string;
  buffer_per_bag: number;
  price_list: ClothBagPriceListRow[];
}

export interface ClothBagEstimateOption {
  index: number;
  id: string;
  group: string;
  size: string;
  variant: string;
  bag_price: number;
  print_per_side: number;
  print_per_bag: number;
  unit_total: number;
  bags_subtotal: number;
  board_charge: number;
  total: number;
}

export interface ClothBagEstimateRequest {
  size: string;
  qty: number;
  variant_index: number;
  print_type: 'none' | 'single' | 'multi';
  sides: number;
  buffer_per_bag: number;
}

export interface ClothBagEstimateResponse {
  size: string;
  qty: number;
  min_qty: number;
  ok_qty: boolean;
  print_type: 'none' | 'single' | 'multi';
  sides: number;
  printed: boolean;
  buffer_per_bag: number;
  board_charge_value: number;
  courier_note: string;
  options: ClothBagEstimateOption[];
  selected: ClothBagEstimateOption | null;
  quote_text: string;
}

export interface ExpenseItem {
  id: number;
  title: string;
  category: string;
  amount: number;
  expense_date: string;
  quotation_bill_no: string;
  notes: string;
  created_by: string;
  created_at: string;
}

export type ExpensePayload = Omit<ExpenseItem, 'id' | 'created_by' | 'created_at'>;

export interface FinanceQuotationRow {
  id: number;
  bill_number: string;
  client_name: string;
  quotation_date: string;
  status: QuotationStatus;
  created_by: string;
  grand_total: number;
  actual_cost: number;
  extra_expenses: number;
  expected_profit: number;
}

export interface FinanceSummary {
  scope: 'all' | 'own';
  quotations_count: number;
  total_quoted: number;
  confirmed_value: number;
  closed_value: number;
  total_actual_cost: number;
  expected_profit: number;
  total_expenses: number;
  net_profit: number;
  stage_breakdown: Record<string, { count: number; quoted: number; cost: number; profit: number }>;
  category_breakdown: Record<string, number>;
  quotations: FinanceQuotationRow[];
  expenses: ExpenseItem[];
}

export interface AdminUserItem {
  id: number;
  username: string;
  role: AdminRole;
  created_at: string;
  is_current: boolean;
}
