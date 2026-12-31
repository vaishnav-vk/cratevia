import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  AdminRole,
  AdminUserItem,
  EnquiryItem,
  FancyNumber,
  FancyNumberPayload,
  MediaFileItem,
  PortfolioItem,
  PortfolioPayload,
  ProcessStep,
  ServiceItem,
  ServicePayload,
  SiteSettings,
  TestimonialItem,
  TestimonialPayload,
  VendorContact,
  VendorPayload,
} from '../../core/models/site.models';
import { AdminAuthService } from '../../core/services/admin-auth.service';
import {
  BUILTIN_IMAGES,
  DEFAULT_SETTINGS,
  SiteContentService,
} from '../../core/services/site-content.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmModal } from '../../shared/confirm-modal/confirm-modal';
import { ExpenseDashboard } from './expense-dashboard/expense-dashboard';
import { PriceCalculator } from './price-calculator/price-calculator';
import { QuotationMaker } from './quotation-maker/quotation-maker';
import { QuotationTracker } from './quotation-tracker/quotation-tracker';

type AdminTab =
  | 'overview'
  | 'services'
  | 'testimonials'
  | 'calculator'
  | 'quotations'
  | 'tracker'
  | 'expenses'
  | 'brand'
  | 'content'
  | 'portfolio'
  | 'numbers'
  | 'enquiries'
  | 'vendors'
  | 'admins';

interface DeleteTarget {
  kind: 'service' | 'portfolio' | 'number' | 'testimonial' | 'enquiry' | 'vendor' | 'admin';
  id: number;
  label: string;
}

@Component({
  selector: 'app-admin',
  imports: [FormsModule, RouterLink, ConfirmModal, ExpenseDashboard, PriceCalculator, QuotationMaker, QuotationTracker],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class AdminPage implements OnInit {
  readonly auth = inject(AdminAuthService);
  readonly site = inject(SiteContentService);
  readonly theme = inject(ThemeService);
  private readonly toast = inject(ToastService);

  readonly builtinImages = BUILTIN_IMAGES;
  readonly activeTab = signal<AdminTab>('overview');
  readonly mobileMenuOpen = signal(false);
  readonly loadingData = signal(false);
  readonly authSubmitting = signal(false);
  readonly authError = signal('');
  readonly saving = signal(false);
  readonly uploadingField = signal<string>('');
  readonly maskEmails = signal(true);

  // Auth form fields
  authUsername = '';
  authPassword = '';
  authPasswordConfirm = '';

  // Admin datasets
  readonly servicesList = signal<ServiceItem[]>([]);
  readonly portfolioList = signal<PortfolioItem[]>([]);
  readonly numbersList = signal<FancyNumber[]>([]);
  readonly testimonialsList = signal<TestimonialItem[]>([]);
  readonly enquiriesList = signal<EnquiryItem[]>([]);
  readonly vendorsList = signal<VendorContact[]>([]);
  readonly vendorSearch = signal('');
  readonly adminsList = signal<AdminUserItem[]>([]);
  readonly mediaList = signal<MediaFileItem[]>([]);
  settingsDraft: SiteSettings = structuredClone(DEFAULT_SETTINGS);

  // Computed stats
  readonly featuredCount = computed(() =>
    this.servicesList().filter(s => s.is_featured_on_home && s.is_active).length
  );
  readonly newEnquiriesCount = computed(() =>
    this.enquiriesList().filter(e => e.status === 'new').length
  );
  readonly adminCount = computed(() => this.adminsList().length);
  readonly superAdminCount = computed(
    () => this.adminsList().filter(a => a.role === 'super_admin').length
  );
  readonly companyAdminCount = computed(
    () => this.adminsList().filter(a => a.role === 'company_admin').length
  );
  readonly filteredVendors = computed(() => {
    const q = this.vendorSearch().trim().toLowerCase();
    if (!q) return this.vendorsList();
    return this.vendorsList().filter(
      v =>
        v.name.toLowerCase().includes(q) ||
        v.provides.toLowerCase().includes(q) ||
        v.mobile_number.toLowerCase().includes(q) ||
        v.moq.toLowerCase().includes(q)
    );
  });

  // Modals
  readonly serviceModalOpen = signal(false);
  readonly editingServiceId = signal<number | null>(null);
  serviceDraft: ServicePayload = this.emptyServiceDraft();

  readonly portfolioModalOpen = signal(false);
  readonly editingPortfolioId = signal<number | null>(null);
  portfolioDraft: PortfolioPayload = this.emptyPortfolioDraft();

  readonly numberModalOpen = signal(false);
  readonly editingNumberId = signal<number | null>(null);
  numberDraft: FancyNumberPayload = this.emptyNumberDraft();

  readonly testimonialModalOpen = signal(false);
  readonly editingTestimonialId = signal<number | null>(null);
  testimonialDraft: TestimonialPayload = this.emptyTestimonialDraft();

  readonly vendorModalOpen = signal(false);
  readonly editingVendorId = signal<number | null>(null);
  vendorDraft: VendorPayload = this.emptyVendorDraft();

  readonly adminModalOpen = signal(false);
  newAdminUsername = '';
  newAdminPassword = '';
  newAdminConfirm = '';
  newAdminRole: AdminRole = 'company_admin';
  readonly newAdminError = signal('');

  readonly deleteTarget = signal<DeleteTarget | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      await this.auth.checkStatus();
      if (this.auth.authenticated()) {
        await this.loadAllAdminData();
      }
    } catch {
      this.authError.set('Cannot reach backend server. Ensure FastAPI is running on port 8000.');
    }
  }

  async submitSetup(): Promise<void> {
    this.authError.set('');
    if (this.authPassword.length < 8) {
      this.authError.set('Password must be at least 8 characters long.');
      return;
    }
    if (this.authPassword !== this.authPasswordConfirm) {
      this.authError.set('Passwords do not match.');
      return;
    }
    this.authSubmitting.set(true);
    try {
      await this.auth.setupAdmin(this.authUsername.trim(), this.authPassword);
      this.authPassword = '';
      this.authPasswordConfirm = '';
      this.toast.show('Admin account created.');
      await this.loadAllAdminData();
    } catch (err: unknown) {
      this.authError.set(this.extractError(err, 'Could not create admin account.'));
    } finally {
      this.authSubmitting.set(false);
    }
  }

  async submitLogin(): Promise<void> {
    this.authError.set('');
    this.authSubmitting.set(true);
    try {
      await this.auth.login(this.authUsername.trim(), this.authPassword);
      this.authPassword = '';
      this.toast.show('Welcome back to Cratevia Studio Admin.');
      await this.loadAllAdminData();
    } catch (err: unknown) {
      this.authError.set(this.extractError(err, 'Invalid username or password.'));
    } finally {
      this.authSubmitting.set(false);
    }
  }

  async signOut(): Promise<void> {
    await this.auth.logout();
    this.servicesList.set([]);
    this.portfolioList.set([]);
    this.numbersList.set([]);
    this.testimonialsList.set([]);
    this.enquiriesList.set([]);
    this.vendorsList.set([]);
    this.adminsList.set([]);
    this.mediaList.set([]);
    this.toast.show('Signed out.', 'info');
  }

  async loadAllAdminData(retried = false): Promise<void> {
    this.loadingData.set(true);
    try {
      const [settings, services, portfolio, numbers, testimonials, enquiries, media] =
        await Promise.all([
          this.auth.getSettings(),
          this.auth.listServices(),
          this.auth.listPortfolio(),
          this.auth.listFancyNumbers(),
          this.auth.listTestimonials(),
          this.auth.listEnquiries(),
          this.auth.listMedia(),
        ]);
      this.settingsDraft = structuredClone(settings);
      if (!Array.isArray(this.settingsDraft.process_steps)) {
        this.settingsDraft.process_steps = [];
      }
      this.servicesList.set(services);
      this.portfolioList.set(portfolio);
      this.numbersList.set(numbers);
      this.testimonialsList.set(testimonials);
      this.enquiriesList.set(enquiries);
      this.mediaList.set(media);
      // Only Super Admins can load & manage admin accounts and vendor contacts
      if (this.auth.isSuperAdmin()) {
        const [admins, vendors] = await Promise.all([
          this.auth.listAdmins(),
          this.auth.listVendors(),
        ]);
        this.adminsList.set(admins);
        this.vendorsList.set(vendors);
      } else {
        this.adminsList.set([]);
        this.vendorsList.set([]);
        if (this.activeTab() === 'admins' || this.activeTab() === 'vendors') {
          this.activeTab.set('overview');
        }
      }
    } catch (err: unknown) {
      const status =
        err && typeof err === 'object' && 'status' in err
          ? Number((err as { status?: number }).status)
          : 0;
      if (status === 401 && !retried) {
        await new Promise(resolve => setTimeout(resolve, 250));
        await this.loadAllAdminData(true);
        return;
      }
      if (status === 401) {
        this.auth.authenticated.set(false);
        this.authError.set('Your session expired. Please sign in again.');
        return;
      }
      this.toast.show(this.extractError(err, 'Failed to load admin data.'), 'error');
    } finally {
      this.loadingData.set(false);
    }
  }

  readonly websiteTabs: { key: AdminTab; label: string }[] = [
    { key: 'services', label: 'Home Services' },
    { key: 'testimonials', label: 'Testimonials' },
    { key: 'brand', label: 'Brand & Theme' },
    { key: 'content', label: 'Copy & Story' },
    { key: 'portfolio', label: 'Portfolio' },
    { key: 'numbers', label: 'Fancy Numbers' },
  ];

  isWebsiteTab(): boolean {
    return this.websiteTabs.some(t => t.key === this.activeTab());
  }

  setTab(tab: AdminTab): void {
    this.activeTab.set(tab);
    this.mobileMenuOpen.set(false);
  }

  currentTabLabel(): string {
    const map: Record<AdminTab, string> = {
      overview: 'Overview',
      services: 'Website · Services',
      testimonials: 'Website · Reviews',
      brand: 'Website · Brand',
      content: 'Website · Story',
      portfolio: 'Website · Work',
      numbers: 'Website · Numbers',
      calculator: 'Price Calculator',
      quotations: 'Quotations',
      tracker: 'Progress Tracker',
      expenses: 'Expenses & Profit',
      enquiries: 'Enquiries',
      vendors: 'Vendors Contacts',
      admins: 'Team Admins',
    };
    return map[this.activeTab()] ?? 'Dashboard';
  }

  // ---- Vendors Contacts (Super Admin only) ----
  openNewVendor(): void {
    this.editingVendorId.set(null);
    this.vendorDraft = this.emptyVendorDraft();
    this.vendorModalOpen.set(true);
  }

  openEditVendor(v: VendorContact): void {
    this.editingVendorId.set(v.id);
    this.vendorDraft = {
      name: v.name,
      provides: v.provides,
      mobile_number: v.mobile_number,
      moq: v.moq,
      extra_details: v.extra_details,
    };
    this.vendorModalOpen.set(true);
  }

  async saveVendor(): Promise<void> {
    if (!this.vendorDraft.name.trim() || !this.vendorDraft.provides.trim() || !this.vendorDraft.mobile_number.trim()) {
      this.toast.show('Name, what they provide, and mobile number are required.', 'error');
      return;
    }
    this.saving.set(true);
    try {
      const id = this.editingVendorId();
      if (id === null) {
        await this.auth.createVendor(this.vendorDraft);
        this.toast.show('Vendor contact saved.');
      } else {
        await this.auth.updateVendor(id, this.vendorDraft);
        this.toast.show('Vendor contact updated.');
      }
      this.vendorModalOpen.set(false);
      this.vendorsList.set(await this.auth.listVendors());
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not save vendor contact.'), 'error');
    } finally {
      this.saving.set(false);
    }
  }

  vendorWhatsappUrl(v: VendorContact): string {
    const raw = (v.mobile_number || '').replace(/\D/g, '');
    const phone = raw.length === 10 ? `91${raw}` : raw;
    const msg = `Hi ${v.name}, reaching out from CRATEVIA regarding ${v.provides}.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  enquiryWhatsappUrl(e: EnquiryItem): string {
    const raw = (e.phone || '').replace(/\D/g, '');
    const phone = raw.length === 10 ? `91${raw}` : raw;
    const msg = `Hi ${e.name}, thanks for reaching out to CRATEVIA regarding ${e.service}!`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  // ---- Admins Management (Super Admin only) ----
  openNewAdmin(): void {
    this.newAdminUsername = '';
    this.newAdminPassword = '';
    this.newAdminConfirm = '';
    this.newAdminRole = 'company_admin';
    this.newAdminError.set('');
    this.adminModalOpen.set(true);
  }

  async saveNewAdmin(): Promise<void> {
    this.newAdminError.set('');
    const username = this.newAdminUsername.trim();
    if (!username || username.length < 3) {
      this.newAdminError.set('Please enter a valid email or username (min 3 characters).');
      return;
    }
    if (this.newAdminPassword.length < 8) {
      this.newAdminError.set('Password must be at least 8 characters long.');
      return;
    }
    if (this.newAdminPassword !== this.newAdminConfirm) {
      this.newAdminError.set('Passwords do not match.');
      return;
    }
    this.saving.set(true);
    try {
      await this.auth.createAdmin(username, this.newAdminPassword, this.newAdminRole);
      this.newAdminPassword = '';
      this.newAdminConfirm = '';
      this.adminModalOpen.set(false);
      this.adminsList.set(await this.auth.listAdmins());
      this.toast.show(
        `${this.newAdminRole === 'super_admin' ? 'Super Admin' : 'Company Admin'} "${username}" created.`
      );
    } catch (err: unknown) {
      this.newAdminError.set(this.extractError(err, 'Could not create admin account.'));
    } finally {
      this.saving.set(false);
    }
  }

  async changeAdminRole(item: AdminUserItem, event: Event): Promise<void> {
    const role = (event.target as HTMLSelectElement).value as AdminRole;
    try {
      const updated = await this.auth.updateAdminRole(item.id, role);
      this.adminsList.update(list => list.map(a => (a.id === item.id ? updated : a)));
      this.toast.show(`Updated role for ${item.username}.`);
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not update role.'), 'error');
      this.adminsList.set(await this.auth.listAdmins());
    }
  }

  roleLabel(role: AdminRole): string {
    return role === 'super_admin' ? 'Super Admin' : 'Company Admin';
  }

  formatDate(iso: string): string {
    if (!iso) return 'Active';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? 'Active' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // ---- Services Management ----
  openNewService(): void {
    this.editingServiceId.set(null);
    this.serviceDraft = this.emptyServiceDraft();
    this.serviceDraft.display_order = this.servicesList().length;
    this.serviceModalOpen.set(true);
  }

  openEditService(item: ServiceItem): void {
    this.editingServiceId.set(item.id);
    this.serviceDraft = {
      title: item.title,
      slug: item.slug,
      category: item.category,
      short_description: item.short_description,
      full_description: item.full_description,
      image_url: item.image_url,
      cta_label: item.cta_label,
      cta_link: item.cta_link,
      display_order: item.display_order,
      is_featured_on_home: item.is_featured_on_home,
      is_wide_card: item.is_wide_card,
      is_active: item.is_active,
    };
    this.serviceModalOpen.set(true);
  }

  async saveService(): Promise<void> {
    if (!this.serviceDraft.title.trim()) {
      this.toast.show('Service title is required.', 'error');
      return;
    }
    this.saving.set(true);
    try {
      const id = this.editingServiceId();
      if (id === null) {
        await this.auth.createService(this.serviceDraft);
        this.toast.show('Service added.');
      } else {
        await this.auth.updateService(id, this.serviceDraft);
        this.toast.show('Service updated.');
      }
      this.serviceModalOpen.set(false);
      this.servicesList.set(await this.auth.listServices());
      await this.site.loadSite();
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not save service.'), 'error');
    } finally {
      this.saving.set(false);
    }
  }

  async toggleServiceFlag(
    item: ServiceItem,
    flag: 'is_featured_on_home' | 'is_wide_card' | 'is_active'
  ): Promise<void> {
    const payload: ServicePayload = {
      title: item.title,
      slug: item.slug,
      category: item.category,
      short_description: item.short_description,
      full_description: item.full_description,
      image_url: item.image_url,
      cta_label: item.cta_label,
      cta_link: item.cta_link,
      display_order: item.display_order,
      is_featured_on_home: flag === 'is_featured_on_home' ? !item.is_featured_on_home : item.is_featured_on_home,
      is_wide_card: flag === 'is_wide_card' ? !item.is_wide_card : item.is_wide_card,
      is_active: flag === 'is_active' ? !item.is_active : item.is_active,
    };
    try {
      const updated = await this.auth.updateService(item.id, payload);
      this.servicesList.update(list => list.map(s => (s.id === item.id ? updated : s)));
      await this.site.loadSite();
      this.toast.show('Home display updated.');
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not update service.'), 'error');
    }
  }

  async moveService(index: number, delta: -1 | 1): Promise<void> {
    const list = [...this.servicesList()];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    try {
      const reordered = await this.auth.reorderServices(list.map(s => s.id));
      this.servicesList.set(reordered);
      await this.site.loadSite();
      this.toast.show('Display order saved.');
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not reorder services.'), 'error');
    }
  }

  // ---- Testimonials ----
  openNewTestimonial(): void {
    this.editingTestimonialId.set(null);
    this.testimonialDraft = this.emptyTestimonialDraft();
    this.testimonialDraft.display_order = this.testimonialsList().length;
    this.testimonialModalOpen.set(true);
  }

  openEditTestimonial(item: TestimonialItem): void {
    this.editingTestimonialId.set(item.id);
    this.testimonialDraft = {
      client_name: item.client_name,
      company: item.company,
      product_name: item.product_name,
      quote: item.quote,
      rating: item.rating,
      image_url: item.image_url,
      is_featured_on_home: item.is_featured_on_home,
      display_order: item.display_order,
      is_active: item.is_active,
    };
    this.testimonialModalOpen.set(true);
  }

  async saveTestimonial(): Promise<void> {
    if (!this.testimonialDraft.client_name.trim() || !this.testimonialDraft.quote.trim()) {
      this.toast.show('Client name and review quote are required.', 'error');
      return;
    }
    this.saving.set(true);
    try {
      const id = this.editingTestimonialId();
      if (id === null) {
        await this.auth.createTestimonial(this.testimonialDraft);
        this.toast.show('Testimonial added.');
      } else {
        await this.auth.updateTestimonial(id, this.testimonialDraft);
        this.toast.show('Testimonial updated.');
      }
      this.testimonialModalOpen.set(false);
      this.testimonialsList.set(await this.auth.listTestimonials());
      await this.site.loadSite();
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not save testimonial.'), 'error');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- Settings ----
  async saveSettings(): Promise<void> {
    this.saving.set(true);
    try {
      const saved = await this.auth.updateSettings(this.settingsDraft);
      this.settingsDraft = structuredClone(saved);
      await this.site.loadSite();
      this.toast.show('Site settings saved & published.');
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not save settings.'), 'error');
    } finally {
      this.saving.set(false);
    }
  }

  resetThemeColors(): void {
    this.settingsDraft.accent_color = '#6B442A';
    this.settingsDraft.accent_hover_color = '#8A5B3B';
    this.settingsDraft.light_bg_color = '#F4F0E9';
    this.settingsDraft.dark_bg_color = '#121211';
    this.theme.applyBrandColors(this.settingsDraft);
  }

  previewColors(): void {
    this.theme.applyBrandColors(this.settingsDraft);
  }

  addProcessStep(): void {
    const num = String(this.settingsDraft.process_steps.length + 1).padStart(2, '0');
    const step: ProcessStep = { number: num, title: 'New Step', description: 'Describe this step.' };
    this.settingsDraft.process_steps = [...this.settingsDraft.process_steps, step];
  }

  removeProcessStep(index: number): void {
    this.settingsDraft.process_steps = this.settingsDraft.process_steps.filter((_, i) => i !== index);
  }

  // ---- Portfolio ----
  openNewPortfolio(): void {
    this.editingPortfolioId.set(null);
    this.portfolioDraft = this.emptyPortfolioDraft();
    this.portfolioDraft.display_order = this.portfolioList().length;
    this.portfolioModalOpen.set(true);
  }

  openEditPortfolio(item: PortfolioItem): void {
    this.editingPortfolioId.set(item.id);
    this.portfolioDraft = {
      title: item.title,
      category: item.category,
      project_type: item.project_type,
      description: item.description,
      image_url: item.image_url,
      display_order: item.display_order,
      is_active: item.is_active,
    };
    this.portfolioModalOpen.set(true);
  }

  async savePortfolio(): Promise<void> {
    if (!this.portfolioDraft.title.trim()) {
      this.toast.show('Project title is required.', 'error');
      return;
    }
    this.saving.set(true);
    try {
      const id = this.editingPortfolioId();
      if (id === null) {
        await this.auth.createPortfolio(this.portfolioDraft);
        this.toast.show('Portfolio project added.');
      } else {
        await this.auth.updatePortfolio(id, this.portfolioDraft);
        this.toast.show('Portfolio project updated.');
      }
      this.portfolioModalOpen.set(false);
      this.portfolioList.set(await this.auth.listPortfolio());
      await this.site.loadSite();
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not save portfolio item.'), 'error');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- Fancy Numbers ----
  openNewNumber(): void {
    this.editingNumberId.set(null);
    this.numberDraft = this.emptyNumberDraft();
    this.numberDraft.display_order = this.numbersList().length;
    this.numberModalOpen.set(true);
  }

  openEditNumber(item: FancyNumber): void {
    this.editingNumberId.set(item.id);
    this.numberDraft = {
      number_display: item.number_display,
      category: item.category,
      price_label: item.price_label,
      status: item.status,
      notes: item.notes,
      is_featured: item.is_featured,
      display_order: item.display_order,
    };
    this.numberModalOpen.set(true);
  }

  async saveNumber(): Promise<void> {
    if (!this.numberDraft.number_display.trim()) {
      this.toast.show('Mobile number is required.', 'error');
      return;
    }
    this.saving.set(true);
    try {
      const id = this.editingNumberId();
      if (id === null) {
        await this.auth.createFancyNumber(this.numberDraft);
        this.toast.show('Fancy number added.');
      } else {
        await this.auth.updateFancyNumber(id, this.numberDraft);
        this.toast.show('Fancy number updated.');
      }
      this.numberModalOpen.set(false);
      this.numbersList.set(await this.auth.listFancyNumbers());
      await this.site.loadSite();
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not save fancy number.'), 'error');
    } finally {
      this.saving.set(false);
    }
  }

  // ---- Enquiries ----
  async updateEnquiryStatus(item: EnquiryItem, event: Event): Promise<void> {
    const status = (event.target as HTMLSelectElement).value as 'new' | 'contacted' | 'closed';
    try {
      const updated = await this.auth.updateEnquiryStatus(item.id, status);
      this.enquiriesList.update(list => list.map(e => (e.id === item.id ? updated : e)));
      this.toast.show('Enquiry status updated.');
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Could not update enquiry.'), 'error');
    }
  }

  formatEmail(email: string): string {
    if (!this.maskEmails()) return email;
    const [local, domain] = email.split('@');
    if (!domain) return '***';
    return `${local.slice(0, 2)}***@${domain}`;
  }

  // ---- Image Upload ----
  async onUploadFile(
    event: Event,
    targetField:
      | 'service'
      | 'portfolio'
      | 'testimonial'
      | 'logo_light_url'
      | 'logo_dark_url'
      | 'hero_image_url'
      | 'story_image_url'
      | 'cta_image_url'
  ): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploadingField.set(targetField);
    try {
      const uploaded = await this.auth.uploadImage(file);
      if (targetField === 'service') {
        this.serviceDraft.image_url = uploaded.url;
      } else if (targetField === 'portfolio') {
        this.portfolioDraft.image_url = uploaded.url;
      } else if (targetField === 'testimonial') {
        this.testimonialDraft.image_url = uploaded.url;
      } else {
        this.settingsDraft[targetField] = uploaded.url;
      }
      this.mediaList.set(await this.auth.listMedia());
      this.toast.show('Image uploaded. Click Save to publish.');
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Image upload failed (PNG/JPG/WebP, max 5 MB).'), 'error');
    } finally {
      this.uploadingField.set('');
      input.value = '';
    }
  }

  // ---- Delete Confirmation ----
  requestDelete(kind: DeleteTarget['kind'], id: number, label: string): void {
    this.deleteTarget.set({ kind, id, label });
  }

  async confirmDelete(): Promise<void> {
    const target = this.deleteTarget();
    if (!target) return;
    this.deleteTarget.set(null);
    try {
      if (target.kind === 'service') {
        await this.auth.deleteService(target.id);
        this.servicesList.set(await this.auth.listServices());
      } else if (target.kind === 'portfolio') {
        await this.auth.deletePortfolio(target.id);
        this.portfolioList.set(await this.auth.listPortfolio());
      } else if (target.kind === 'number') {
        await this.auth.deleteFancyNumber(target.id);
        this.numbersList.set(await this.auth.listFancyNumbers());
      } else if (target.kind === 'testimonial') {
        await this.auth.deleteTestimonial(target.id);
        this.testimonialsList.set(await this.auth.listTestimonials());
      } else if (target.kind === 'vendor') {
        await this.auth.deleteVendor(target.id);
        this.vendorsList.set(await this.auth.listVendors());
      } else if (target.kind === 'admin') {
        await this.auth.deleteAdmin(target.id);
        this.adminsList.set(await this.auth.listAdmins());
      } else {
        await this.auth.deleteEnquiry(target.id);
        this.enquiriesList.set(await this.auth.listEnquiries());
      }
      await this.site.loadSite();
      this.toast.show(`Deleted "${target.label}".`);
    } catch (err: unknown) {
      this.toast.show(this.extractError(err, 'Delete failed.'), 'error');
    }
  }

  private emptyServiceDraft(): ServicePayload {
    return {
      title: '',
      slug: null,
      category: 'Packaging',
      short_description: '',
      full_description: '',
      image_url: 'assets/images/paper-bags.jpg',
      cta_label: 'Get Quote',
      cta_link: '/request-a-quote',
      display_order: 0,
      is_featured_on_home: true,
      is_wide_card: false,
      is_active: true,
    };
  }

  private emptyPortfolioDraft(): PortfolioPayload {
    return {
      title: '',
      category: 'Packaging',
      project_type: '',
      description: '',
      image_url: 'assets/images/paper-bags.jpg',
      display_order: 0,
      is_active: true,
    };
  }

  private emptyNumberDraft(): FancyNumberPayload {
    return {
      number_display: '',
      category: 'VIP',
      price_label: 'Enquire for price',
      status: 'available',
      notes: '',
      is_featured: true,
      display_order: 0,
    };
  }

  private emptyVendorDraft(): VendorPayload {
    return {
      name: '',
      provides: '',
      mobile_number: '',
      moq: '',
      extra_details: '',
    };
  }

  private emptyTestimonialDraft(): TestimonialPayload {
    return {
      client_name: '',
      company: '',
      product_name: '',
      quote: '',
      rating: 5,
      image_url: 'assets/images/paper-bags.jpg',
      is_featured_on_home: true,
      display_order: 0,
      is_active: true,
    };
  }

  private extractError(err: unknown, fallback: string): string {
    if (err && typeof err === 'object' && 'error' in err) {
      const payload = (err as { error?: { detail?: unknown } }).error;
      if (typeof payload?.detail === 'string') return payload.detail;
    }
    return fallback;
  }
}
