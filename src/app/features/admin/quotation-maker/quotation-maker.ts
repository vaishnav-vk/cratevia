import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  QuotationLineItem,
  QuotationPayload,
  QuotationRecord,
  QuotationStatus,
} from '../../../core/models/site.models';
import { AdminAuthService } from '../../../core/services/admin-auth.service';
import { SiteContentService } from '../../../core/services/site-content.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmModal } from '../../../shared/confirm-modal/confirm-modal';

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

@Component({
  selector: 'app-quotation-maker',
  imports: [FormsModule, ConfirmModal],
  templateUrl: './quotation-maker.html',
  styleUrl: './quotation-maker.css',
})
export class QuotationMaker implements OnInit {
  readonly auth = inject(AdminAuthService);
  readonly site = inject(SiteContentService);
  private readonly toast = inject(ToastService);

  readonly mode = signal<'list' | 'editor'>('list');
  readonly quotations = signal<QuotationRecord[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly statusFilter = signal<'all' | QuotationStatus>('all');
  readonly searchQuery = signal('');
  readonly editingId = signal<number | null>(null);
  readonly editingCreatedBy = signal<string>('');
  readonly deleteCandidate = signal<QuotationRecord | null>(null);

  draft: QuotationPayload = this.emptyDraft('CRV-2026-0001');

  readonly currentCreatorLabel = computed(() =>
    this.editingCreatedBy() || this.auth.username() || 'Admin'
  );

  readonly canTrackCurrent = computed(() => {
    if (this.editingId() === null) return true;
    if (this.auth.isSuperAdmin()) return true;
    const owner = this.editingCreatedBy().trim().toLowerCase();
    return !owner || owner === this.auth.username().trim().toLowerCase();
  });

  canTrack(record: QuotationRecord): boolean {
    if (this.auth.isSuperAdmin()) return true;
    return (record.created_by || '').trim().toLowerCase() === this.auth.username().trim().toLowerCase();
  }

  isMine(createdBy: string): boolean {
    const me = this.auth.username().trim().toLowerCase();
    return !!me && (createdBy || '').trim().toLowerCase() === me;
  }

  readonly filteredQuotations = computed(() => {
    const f = this.statusFilter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.quotations().filter(item => {
      if (f !== 'all' && item.status !== f) return false;
      if (!q) return true;
      return (
        item.bill_number.toLowerCase().includes(q) ||
        item.client_name.toLowerCase().includes(q) ||
        item.client_phone.toLowerCase().includes(q)
      );
    });
  });

  readonly approvedValue = computed(() =>
    this.quotations()
      .filter(q =>
        q.status === 'closed' ||
        q.status === 'balance_received' ||
        q.status === 'dispatched' ||
        q.status === 'advance_received' ||
        q.status === 'in_manufacturing' ||
        q.status === 'approved'
      )
      .reduce((acc, q) => acc + q.grand_total, 0)
  );

  stageShortLabel(status: string): string {
    const map: Record<string, string> = {
      all: 'All',
      draft: 'Draft',
      sent: 'Sent',
      quotation_sent: 'Sent',
      advance_received: 'Advance Paid',
      in_manufacturing: 'Processing',
      balance_received: 'Balance Paid',
      dispatched: 'Dispatched',
      closed: 'Closed',
      approved: 'Approved',
      rejected: 'Rejected',
    };
    return map[status] ?? status;
  }

  ngOnInit(): void {
    void this.loadQuotations();
  }

  async loadQuotations(): Promise<void> {
    this.loading.set(true);
    try {
      this.quotations.set(await this.auth.listQuotations());
    } catch {
      this.toast.show('Could not load saved quotations.', 'error');
    } finally {
      this.loading.set(false);
    }
  }

  async startNewQuotation(): Promise<void> {
    let nextNo = 'CRV-2026-0001';
    try {
      const res = await this.auth.nextQuotationNumber();
      nextNo = res.bill_number;
    } catch {
      // Fallback safely
    }
    this.editingId.set(null);
    this.editingCreatedBy.set(this.auth.username());
    this.draft = this.emptyDraft(nextNo);
    this.mode.set('editor');
  }

  editQuotation(record: QuotationRecord): void {
    this.editingId.set(record.id);
    this.editingCreatedBy.set(record.created_by);
    this.draft = {
      bill_number: record.bill_number,
      quotation_date: record.quotation_date,
      prepared_at: record.prepared_at,
      status: record.status,
      company_name: record.company_name,
      company_phone: record.company_phone,
      company_email: record.company_email,
      company_address: record.company_address,
      client_name: record.client_name,
      client_phone: record.client_phone,
      client_email: record.client_email,
      client_address: record.client_address,
      items: record.items.map(i => ({ ...i })),
      actual_cost: record.actual_cost ?? 0,
      extra_expenses: record.extra_expenses ?? 0,
      term_advance: record.term_advance,
      term_delivery: record.term_delivery,
      notes: record.notes,
    };
    this.mode.set('editor');
  }

  previewAndPrint(record: QuotationRecord): void {
    this.editQuotation(record);
    setTimeout(() => this.downloadPdf(), 180);
  }

  addLineItem(): void {
    this.draft.items = [
      ...this.draft.items,
      { product: '', size: '', quantity: 100, rate: 0, amount: 0 },
    ];
  }

  removeLineItem(index: number): void {
    if (this.draft.items.length <= 1) return;
    this.draft.items = this.draft.items.filter((_, i) => i !== index);
  }

  recalcItem(item: QuotationLineItem): void {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    item.amount = Math.round(qty * rate * 100) / 100;
  }

  get grandTotal(): number {
    return Math.round(
      this.draft.items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.rate) || 0), 0)
    );
  }

  get halfAdvance(): number {
    return Math.round(this.grandTotal * 0.5);
  }

  get halfDelivery(): number {
    return this.grandTotal - this.halfAdvance;
  }

  get totalInternalCost(): number {
    return (Number(this.draft.actual_cost) || 0) + (Number(this.draft.extra_expenses) || 0);
  }

  get expectedProfit(): number {
    return this.grandTotal - this.totalInternalCost;
  }

  get expectedMarginPct(): number {
    return this.grandTotal > 0 ? (this.expectedProfit / this.grandTotal) * 100 : 0;
  }

  formatInr(value: number): string {
    return INR.format(Number.isFinite(value) ? value : 0).replace(/\.00$/, '');
  }

  async saveQuotation(): Promise<void> {
    if (!this.draft.bill_number.trim()) {
      this.toast.show('Bill number is required.', 'error');
      return;
    }
    const validItems = this.draft.items.filter(i => i.product.trim().length > 0);
    if (validItems.length === 0) {
      this.toast.show('Add at least one product item.', 'error');
      return;
    }
    const payload: QuotationPayload = {
      ...this.draft,
      items: validItems.map(i => ({
        ...i,
        quantity: Number(i.quantity) || 1,
        rate: Number(i.rate) || 0,
        amount: Math.round((Number(i.quantity) || 1) * (Number(i.rate) || 0) * 100) / 100,
      })),
    };

    this.saving.set(true);
    try {
      const id = this.editingId();
      if (id === null) {
        const created = await this.auth.createQuotation(payload);
        this.editingId.set(created.id);
        this.editingCreatedBy.set(created.created_by);
        this.toast.show(`Saved quotation ${created.bill_number}.`);
      } else {
        const updated = await this.auth.updateQuotation(id, payload);
        this.toast.show(`Updated quotation ${updated.bill_number}.`);
      }
      await this.loadQuotations();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'error' in err
          ? (err as { error?: { detail?: string } }).error?.detail
          : undefined;
      this.toast.show(msg || 'Could not save quotation.', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  async quickStatus(record: QuotationRecord, event: Event): Promise<void> {
    const status = (event.target as HTMLSelectElement).value as QuotationStatus;
    try {
      const updated = await this.auth.updateQuotationStatus(record.id, status);
      this.quotations.update(list => list.map(q => (q.id === record.id ? updated : q)));
      this.toast.show(`${record.bill_number} marked as ${status}.`);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'error' in err
          ? (err as { error?: { detail?: string } }).error?.detail
          : undefined;
      this.toast.show(msg || 'Could not update status.', 'error');
    }
  }

  async confirmDelete(): Promise<void> {
    const target = this.deleteCandidate();
    if (!target) return;
    this.deleteCandidate.set(null);
    try {
      await this.auth.deleteQuotation(target.id);
      await this.loadQuotations();
      this.toast.show(`Deleted ${target.bill_number}.`);
    } catch {
      this.toast.show('Could not delete quotation.', 'error');
    }
  }

  downloadPdf(): void {
    const prevTitle = document.title;
    const safeBill = (this.draft.bill_number || 'quotation').replace(/[^A-Za-z0-9_-]/g, '');
    document.title = `CRATEVIA-Quotation-${safeBill}`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 300);
  }

  private emptyDraft(billNumber: string): QuotationPayload {
    const s = this.site.settings();
    const now = new Date();
    const isoDate = now.toISOString().slice(0, 10);
    const preparedLabel = now.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      bill_number: billNumber,
      quotation_date: isoDate,
      prepared_at: preparedLabel,
      status: 'draft',
      company_name: s.brand_name || 'CRATEVIA',
      company_phone: s.contact_phone || '+91 9947002288',
      company_email: '',
      company_address: s.contact_address || 'Kozhikode (Calicut), Kerala, India',
      client_name: '',
      client_phone: '',
      client_email: '',
      client_address: '',
      items: [{ product: 'Custom Kraft Paper Bags', size: '10 × 12 × 4 in', quantity: 500, rate: 18, amount: 9000 }],
      actual_cost: 0,
      extra_expenses: 0,
      term_advance: '50% advance before production begins.',
      term_delivery: '50% after production, before delivery.',
      notes: 'Prices are valid for 14 days from the quotation date. Artwork approval required before production.',
    };
  }
}
