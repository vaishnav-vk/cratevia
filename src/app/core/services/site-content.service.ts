import { HttpClient } from '@angular/common/http';
import { Service, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  FancyNumber,
  LiveFancyNumber,
  LiveNumbersResponse,
  PortfolioItem,
  PublicSiteData,
  ServiceItem,
  SiteSettings,
  TestimonialItem,
} from '../models/site.models';
import { ThemeService } from './theme.service';

export const BUILTIN_IMAGES: { label: string; url: string }[] = [
  { label: 'Website & Automation', url: 'assets/images/website-automation.jpg' },
  { label: 'Fancy Mobile Numbers', url: 'assets/images/fancy-numbers.jpg' },
  { label: 'Studio Cartoon', url: 'assets/illustrations/story-kozhikode.png' },
  { label: 'Packaging Craft Cartoon', url: 'assets/illustrations/story-packaging.png' },
  { label: 'Digital & Numbers Cartoon', url: 'assets/illustrations/story-digital.png' },
  { label: 'Paper Bags', url: 'assets/images/paper-bags.jpg' },
  { label: 'Cloth Bags', url: 'assets/images/cloth-bags.jpg' },
  { label: 'Custom Boxes', url: 'assets/images/custom-boxes.jpg' },
  { label: 'Courier Bags', url: 'assets/images/courier-bags.jpg' },
  { label: 'NFC Cards & Tags', url: 'assets/images/nfc-cards.jpg' },
  { label: 'Packaging Detail', url: 'assets/images/packaging-detail.jpg' },
  { label: 'Hero Collection', url: 'assets/images/hero-packaging.jpg' },
  { label: 'Studio Flatlay', url: 'assets/images/quotation-image.jpg' },
];

export const DEFAULT_SETTINGS: SiteSettings = {
  brand_name: 'CRATEVIA',
  brand_tagline: 'PACKAGING / MARKETING TAGS / WEB / FANCY NUMBERS',
  logo_light_url: '',
  logo_dark_url: '',
  accent_color: '#6B442A',
  accent_hover_color: '#8C5A37',
  light_bg_color: '#FAF6F0',
  dark_bg_color: '#16110E',
  hero_eyebrow: 'DESIGN, PACKAGING & DIGITAL STUDIO',
  hero_title_line1: 'CRAFTED TO',
  hero_title_line2: 'MAKE BRANDS',
  hero_title_accent: 'MEMORABLE.',
  hero_description:
    'We craft custom paper bags, cloth bags, marketing tags, websites, business automation, and curated fancy mobile numbers.',
  hero_cta_text: 'Explore Our Services',
  hero_cta_link: '#services',
  hero_secondary_cta_text: 'Request a Quote',
  hero_secondary_cta_link: '/request-a-quote',
  hero_image_url: 'assets/images/hero-packaging.jpg',
  hero_image_caption: '01 / Packaging, Print & Digital Collection',
  services_section_eyebrow: '01 / OUR SERVICES',
  services_section_title: 'Made for your brand.',
  services_section_subtitle:
    'From custom paper & cloth bags to marketing tags, websites, and automation — explore our featured services.',
  story_eyebrow: '02 / OUR STORY',
  story_title: 'Crafted with care. Designed for modern brands.',
  story_subtitle: 'Your creative partner for physical packaging, digital growth, and standout identity.',
  story_body_1:
    'Born in Kozhikode, Kerala, Cratevia specializes in custom packaging — especially paper bags, cloth bags, boxes, and courier mailers — paired with marketing tags and NFC cards.',
  story_body_2:
    'We also build modern websites, smart workflow automation, and offer curated fancy mobile numbers that make your brand unforgettable.',
  story_location: 'Kozhikode, Kerala, India',
  story_image_url: 'assets/images/packaging-detail.jpg',
  story_stat_1_num: '01',
  story_stat_1_label: 'Paper & Cloth Bags',
  story_stat_2_num: '02',
  story_stat_2_label: 'Web & Automation',
  story_stat_3_num: '03',
  story_stat_3_label: 'Fancy Mobile Numbers',
  numbers_section_eyebrow: '03 / FANCY MOBILE NUMBERS',
  numbers_section_title: 'Numbers people remember.',
  numbers_section_subtitle: 'Handpicked VIP, mirror, repeating, and lucky mobile numbers.',
  process_eyebrow: '04 / HOW WE WORK',
  process_title: 'From idea to impact.',
  process_subtitle: 'Four simple steps to bring your project to life.',
  process_steps: [],
  cta_eyebrow: "05 / LET'S COLLABORATE",
  cta_title: "Have a brand idea? Let's build it.",
  cta_description: 'Reach out for packaging, tags, websites, automation, or fancy mobile numbers.',
  cta_button_text: 'Request a Quotation',
  cta_image_url: 'assets/images/quotation-image.jpg',
  contact_email: '',
  contact_phone: '+91 90000 00000',
  contact_whatsapp: '',
  contact_address: 'Kozhikode (Calicut), Kerala, India',
  social_instagram: '',
  footer_tagline:
    'Creative studio crafting paper bags, cloth bags, marketing tags, websites, automation, and fancy mobile numbers.',
};

@Service()
export class SiteContentService {
  private readonly http = inject(HttpClient);
  private readonly theme = inject(ThemeService);

  readonly settings = signal<SiteSettings>(DEFAULT_SETTINGS);
  readonly homeServices = signal<ServiceItem[]>([]);
  readonly services = signal<ServiceItem[]>([]);
  readonly portfolio = signal<PortfolioItem[]>([]);
  readonly fancyNumbers = signal<FancyNumber[]>([]);
  readonly testimonials = signal<TestimonialItem[]>([]);
  readonly liveNumbers = signal<LiveFancyNumber[]>([]);
  readonly liveNumbersCount = signal<number>(0);
  readonly liveNumbersStatus = signal<string>('idle');
  readonly liveNumbersLoading = signal<boolean>(false);
  readonly loading = signal<boolean>(false);
  readonly loaded = signal<boolean>(false);
  readonly error = signal<string>('');

  readonly featuredLiveNumbers = computed(() => this.liveNumbers().slice(0, 6));
  readonly featuredNumbers = computed(() =>
    this.fancyNumbers().filter(n => n.is_featured).slice(0, 4)
  );

  readonly whatsappBasePhone = computed(() => {
    const raw = (
      this.settings().contact_whatsapp ||
      this.settings().contact_phone ||
      '919947002288'
    ).replace(/\D/g, '');
    return raw.length === 10 ? `91${raw}` : raw || '919947002288';
  });

  whatsappUrl(message?: string): string {
    const text =
      message || 'Hi Cratevia! I would like to get a quote for your services.';
    return `https://wa.me/${this.whatsappBasePhone()}?text=${encodeURIComponent(text)}`;
  }

  readonly activeLogoUrl = computed(() => {
    const s = this.settings();
    if (this.theme.mode() === 'dark') {
      return s.logo_dark_url || 'assets/brand/logo-wordmark-dark.png';
    }
    return s.logo_light_url || 'assets/brand/logo-wordmark-light.png';
  });

  readonly activeMonogramUrl = computed(() =>
    this.theme.mode() === 'dark'
      ? 'assets/brand/cv-monogram-light.png'
      : 'assets/brand/cv-monogram-dark.png'
  );

  async loadSite(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const data = await firstValueFrom(this.http.get<PublicSiteData>('/api/site'));
      this.settings.set(data.settings);
      this.homeServices.set(data.home_services);
      this.services.set(data.services);
      this.portfolio.set(data.portfolio);
      this.fancyNumbers.set(data.fancy_numbers);
      this.testimonials.set(data.testimonials ?? []);
      this.theme.applyBrandColors(data.settings);
      this.loaded.set(true);
    } catch {
      this.error.set('Could not load live site content. Showing defaults.');
    } finally {
      this.loading.set(false);
    }
  }

  async loadLiveNumbers(forceRefresh = false): Promise<void> {
    if (!forceRefresh && this.liveNumbers().length > 0) return;
    this.liveNumbersLoading.set(true);
    try {
      const url = forceRefresh ? '/api/fancy-numbers/live?refresh=1' : '/api/fancy-numbers/live';
      const data = await firstValueFrom(this.http.get<LiveNumbersResponse>(url));
      this.liveNumbers.set(data.numbers ?? []);
      this.liveNumbersCount.set(data.count ?? 0);
      this.liveNumbersStatus.set(data.status ?? 'ok');
    } catch {
      this.liveNumbersStatus.set('upstream_error');
    } finally {
      this.liveNumbersLoading.set(false);
    }
  }
}
