import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AdminStatus,
  AdminUserItem,
  EnquiryItem,
  FancyNumber,
  FancyNumberPayload,
  MediaFileItem,
  PortfolioItem,
  PortfolioPayload,
  ServiceItem,
  ServicePayload,
  SiteSettings,
  TestimonialItem,
  TestimonialPayload,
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
  readonly checked = signal<boolean>(false);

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

  createAdmin(username: string, password: string): Promise<AdminUserItem> {
    return firstValueFrom(
      this.http.post<AdminUserItem>(
        '/api/admin/users',
        { username, password },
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
