import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AdminRole,
  AdminStatus,
  AdminUserItem,
  ClothBagEstimateRequest,
  ClothBagEstimateResponse,
  ClothBagMeta,
  EnquiryItem,
  ExpenseItem,
  ExpensePayload,
  FancyNumber,
  FancyNumberPayload,
  FinanceSummary,
  MediaFileItem,
  PaperBagEstimateRequest,
  PaperBagEstimateResponse,
  PaperBagMeta,
  PortfolioItem,
  PortfolioPayload,
  QuotationPayload,
  QuotationRecord,
  QuotationStatus,
  ServiceItem,
  ServicePayload,
  SiteSettings,
  TestimonialItem,
  TestimonialPayload,
  VendorContact,
  VendorPayload,
} from '../models/site.models';

@Service()
export class AdminAuthService {
  private readonly http = inject(HttpClient);

  // Kept strictly in memory (never localStorage) for CSRF protection.
  // Session token stays in an HttpOnly SameSite=Lax cookie managed by the backend.
  private csrfToken = '';

  readonly hasAdmin = signal<boolean>(true);
  readonly authenticated = signal<boolean>(false);
  readonly username = signal<string>('');
  readonly role = signal<AdminRole>('company_admin');
  readonly checked = signal<boolean>(false);

  isSuperAdmin(): boolean {
    return this.role() === 'super_admin';
  }

  private csrfHeaders(): HttpHeaders {
    return new HttpHeaders({ 'X-CSRF-Token': this.csrfToken });
  }

  async checkStatus(): Promise<AdminStatus> {
    const res = await firstValueFrom(
      this.http.get<AdminStatus>('/api/admin/status', { withCredentials: true })
    );
    this.hasAdmin.set(res.has_admin);
    this.authenticated.set(res.authenticated);
    this.username.set(res.username ?? '');
    this.role.set(res.role ?? 'company_admin');
    this.csrfToken = res.csrf_token ?? '';
    this.checked.set(true);
    return res;
  }

  async setupAdmin(username: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<AdminStatus>(
        '/api/admin/setup',
        { username, password },
        { withCredentials: true }
      )
    );
    this.hasAdmin.set(true);
    this.authenticated.set(true);
    this.username.set(res.username ?? username);
    this.role.set(res.role ?? 'super_admin');
    this.csrfToken = res.csrf_token ?? '';
  }

  async login(username: string, password: string): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<AdminStatus>(
        '/api/admin/login',
        { username, password },
        { withCredentials: true }
      )
    );
    this.authenticated.set(true);
    this.username.set(res.username ?? username);
    this.role.set(res.role ?? 'company_admin');
    this.csrfToken = res.csrf_token ?? '';
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post(
          '/api/admin/logout',
          {},
          { withCredentials: true, headers: this.csrfHeaders() }
        )
      );
    } finally {
      this.authenticated.set(false);
      this.username.set('');
      this.role.set('company_admin');
      this.csrfToken = '';
    }
  }

  // Settings
  getSettings(): Promise<SiteSettings> {
    return firstValueFrom(
      this.http.get<SiteSettings>('/api/admin/settings', { withCredentials: true })
    );
  }

  updateSettings(payload: SiteSettings): Promise<SiteSettings> {
    return firstValueFrom(
      this.http.put<SiteSettings>('/api/admin/settings', payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Services
  listServices(): Promise<ServiceItem[]> {
    return firstValueFrom(
      this.http.get<ServiceItem[]>('/api/admin/services', { withCredentials: true })
    );
  }

  createService(payload: ServicePayload): Promise<ServiceItem> {
    return firstValueFrom(
      this.http.post<ServiceItem>('/api/admin/services', payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  updateService(id: number, payload: ServicePayload): Promise<ServiceItem> {
    return firstValueFrom(
      this.http.put<ServiceItem>(`/api/admin/services/${id}`, payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  reorderServices(orderedIds: number[]): Promise<ServiceItem[]> {
    return firstValueFrom(
      this.http.put<ServiceItem[]>(
        '/api/admin/services/reorder',
        { ordered_ids: orderedIds },
        { withCredentials: true, headers: this.csrfHeaders() }
      )
    );
  }

  deleteService(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/services/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Portfolio
  listPortfolio(): Promise<PortfolioItem[]> {
    return firstValueFrom(
      this.http.get<PortfolioItem[]>('/api/admin/portfolio', { withCredentials: true })
    );
  }

  createPortfolio(payload: PortfolioPayload): Promise<PortfolioItem> {
    return firstValueFrom(
      this.http.post<PortfolioItem>('/api/admin/portfolio', payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  updatePortfolio(id: number, payload: PortfolioPayload): Promise<PortfolioItem> {
    return firstValueFrom(
      this.http.put<PortfolioItem>(`/api/admin/portfolio/${id}`, payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  deletePortfolio(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/portfolio/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Fancy Numbers
  listFancyNumbers(): Promise<FancyNumber[]> {
    return firstValueFrom(
      this.http.get<FancyNumber[]>('/api/admin/fancy-numbers', { withCredentials: true })
    );
  }

  createFancyNumber(payload: FancyNumberPayload): Promise<FancyNumber> {
    return firstValueFrom(
      this.http.post<FancyNumber>('/api/admin/fancy-numbers', payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  updateFancyNumber(id: number, payload: FancyNumberPayload): Promise<FancyNumber> {
    return firstValueFrom(
      this.http.put<FancyNumber>(`/api/admin/fancy-numbers/${id}`, payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  deleteFancyNumber(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/fancy-numbers/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Testimonials
  listTestimonials(): Promise<TestimonialItem[]> {
    return firstValueFrom(
      this.http.get<TestimonialItem[]>('/api/admin/testimonials', { withCredentials: true })
    );
  }

  createTestimonial(payload: TestimonialPayload): Promise<TestimonialItem> {
    return firstValueFrom(
      this.http.post<TestimonialItem>('/api/admin/testimonials', payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  updateTestimonial(id: number, payload: TestimonialPayload): Promise<TestimonialItem> {
    return firstValueFrom(
      this.http.put<TestimonialItem>(`/api/admin/testimonials/${id}`, payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  deleteTestimonial(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/testimonials/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Admin Users
  listAdmins(): Promise<AdminUserItem[]> {
    return firstValueFrom(
      this.http.get<AdminUserItem[]>('/api/admin/users', { withCredentials: true })
    );
  }

  createAdmin(username: string, password: string, role: AdminRole = 'company_admin'): Promise<AdminUserItem> {
    return firstValueFrom(
      this.http.post<AdminUserItem>(
        '/api/admin/users',
        { username, password, role },
        { withCredentials: true, headers: this.csrfHeaders() }
      )
    );
  }

  updateAdminRole(id: number, role: AdminRole): Promise<AdminUserItem> {
    return firstValueFrom(
      this.http.patch<AdminUserItem>(
        `/api/admin/users/${id}`,
        { role },
        { withCredentials: true, headers: this.csrfHeaders() }
      )
    );
  }

  deleteAdmin(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/users/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Quotations Maker
  nextQuotationNumber(): Promise<{ bill_number: string }> {
    return firstValueFrom(
      this.http.get<{ bill_number: string }>('/api/admin/quotations/next-number', {
        withCredentials: true,
      })
    );
  }

  listQuotations(trackerOnly = false): Promise<QuotationRecord[]> {
    const url = trackerOnly ? '/api/admin/quotations?tracker=true' : '/api/admin/quotations';
    return firstValueFrom(
      this.http.get<QuotationRecord[]>(url, { withCredentials: true })
    );
  }

  createQuotation(payload: QuotationPayload): Promise<QuotationRecord> {
    return firstValueFrom(
      this.http.post<QuotationRecord>('/api/admin/quotations', payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  updateQuotation(id: number, payload: QuotationPayload): Promise<QuotationRecord> {
    return firstValueFrom(
      this.http.put<QuotationRecord>(`/api/admin/quotations/${id}`, payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  updateQuotationStatus(
    id: number,
    status: QuotationStatus,
    note = ''
  ): Promise<QuotationRecord> {
    return firstValueFrom(
      this.http.patch<QuotationRecord>(
        `/api/admin/quotations/${id}/status`,
        { status, note },
        { withCredentials: true, headers: this.csrfHeaders() }
      )
    );
  }

  deleteQuotation(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/quotations/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Paper Bag Price Calculator (Server-side only — never sends vendor rates or markup)
  getPaperBagMeta(buffer = 2.5): Promise<PaperBagMeta> {
    return firstValueFrom(
      this.http.get<PaperBagMeta>(`/api/admin/paper-bag-calculator/meta?buffer=${encodeURIComponent(String(buffer))}`, {
        withCredentials: true,
      })
    );
  }

  estimatePaperBag(payload: PaperBagEstimateRequest): Promise<PaperBagEstimateResponse> {
    return firstValueFrom(
      this.http.post<PaperBagEstimateResponse>(
        '/api/admin/paper-bag-calculator/estimate',
        payload,
        { withCredentials: true, headers: this.csrfHeaders() }
      )
    );
  }

  // Cloth Bag Price Calculator (Server-side only — never sends cost prices or markup)
  getClothBagMeta(buffer = 0): Promise<ClothBagMeta> {
    return firstValueFrom(
      this.http.get<ClothBagMeta>(`/api/admin/cloth-bag-calculator/meta?buffer=${encodeURIComponent(String(buffer))}`, {
        withCredentials: true,
      })
    );
  }

  estimateClothBag(payload: ClothBagEstimateRequest): Promise<ClothBagEstimateResponse> {
    return firstValueFrom(
      this.http.post<ClothBagEstimateResponse>(
        '/api/admin/cloth-bag-calculator/estimate',
        payload,
        { withCredentials: true, headers: this.csrfHeaders() }
      )
    );
  }

  getClothBagSettings(): Promise<{ markup_per_bag: number }> {
    return firstValueFrom(
      this.http.get<{ markup_per_bag: number }>('/api/admin/cloth-bag-calculator/settings', {
        withCredentials: true,
      })
    );
  }

  updateClothBagSettings(markup_per_bag: number): Promise<{ markup_per_bag: number }> {
    return firstValueFrom(
      this.http.put<{ markup_per_bag: number }>(
        '/api/admin/cloth-bag-calculator/settings',
        { markup_per_bag },
        { withCredentials: true, headers: this.csrfHeaders() }
      )
    );
  }

  // Expenses & Profit Dashboard (Role-scoped on server)
  getFinanceSummary(): Promise<FinanceSummary> {
    return firstValueFrom(
      this.http.get<FinanceSummary>('/api/admin/finance/summary', {
        withCredentials: true,
      })
    );
  }

  createExpense(payload: ExpensePayload): Promise<ExpenseItem> {
    return firstValueFrom(
      this.http.post<ExpenseItem>('/api/admin/expenses', payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  deleteExpense(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/expenses/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Vendors Contacts (Super Admin only)
  listVendors(): Promise<VendorContact[]> {
    return firstValueFrom(
      this.http.get<VendorContact[]>('/api/admin/vendors', { withCredentials: true })
    );
  }

  createVendor(payload: VendorPayload): Promise<VendorContact> {
    return firstValueFrom(
      this.http.post<VendorContact>('/api/admin/vendors', payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  updateVendor(id: number, payload: VendorPayload): Promise<VendorContact> {
    return firstValueFrom(
      this.http.put<VendorContact>(`/api/admin/vendors/${id}`, payload, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  deleteVendor(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/vendors/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Enquiries
  listEnquiries(): Promise<EnquiryItem[]> {
    return firstValueFrom(
      this.http.get<EnquiryItem[]>('/api/admin/enquiries', { withCredentials: true })
    );
  }

  updateEnquiryStatus(id: number, status: 'new' | 'contacted' | 'closed'): Promise<EnquiryItem> {
    return firstValueFrom(
      this.http.patch<EnquiryItem>(
        `/api/admin/enquiries/${id}`,
        { status },
        { withCredentials: true, headers: this.csrfHeaders() }
      )
    );
  }

  deleteEnquiry(id: number): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/admin/enquiries/${id}`, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  // Media Upload
  uploadImage(file: File): Promise<MediaFileItem> {
    const formData = new FormData();
    formData.append('file', file);
    return firstValueFrom(
      this.http.post<MediaFileItem>('/api/admin/media/upload', formData, {
        withCredentials: true,
        headers: this.csrfHeaders(),
      })
    );
  }

  listMedia(): Promise<MediaFileItem[]> {
    return firstValueFrom(
      this.http.get<MediaFileItem[]>('/api/admin/media', { withCredentials: true })
    );
  }
}
