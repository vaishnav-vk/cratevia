import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  QuotationDiscountType,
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
  readonly editorView = signal<'split' | 'edit' | 'preview'>(
    typeof window !== 'undefined' && window.innerWidth < 1120 ? 'edit' : 'split'
  );
  readonly quotations = signal<QuotationRecord[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly statusFilter = signal<'all' | QuotationStatus>('all');
  readonly searchQuery = signal('');
  readonly editingId = signal<number | null>(null);
  readonly editingCreatedBy = signal<string>('');
  readonly deleteCandidate = signal<QuotationRecord | null>(null);

  draft: QuotationPayload = this.emptyDraft('CRV-2026-0001');

  get currentCreatorLabel(): string {
    return (this.draft.created_by_name ?? '').trim();
  }

  displayCreator(record: QuotationRecord): string {
    return (record.created_by_name || '').trim() || this.friendlyNameFromLogin(record.created_by);
  }

  private friendlyNameFromLogin(login: string): string {
    const raw = (login || '').trim();
    if (!raw) return '';
    const base = raw.includes('@') ? raw.split('@')[0] : raw;
    return base
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, ch => ch.toUpperCase())
      .trim();
  }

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
      items: record.items.map(i => {
        const imgs = Array.isArray(i.images) && i.images.length > 0
          ? [...i.images]
          : i.image_url
            ? [i.image_url]
            : [];
        return { ...i, images: imgs, image_url: imgs[0] || '' };
      }),
      discount_type: (record.discount_type as QuotationDiscountType) ?? 'none',
      discount_value: Number(record.discount_value ?? 0),
      discount_label: record.discount_label ?? '',
      actual_cost: record.actual_cost ?? 0,
      extra_expenses: record.extra_expenses ?? 0,
      term_advance: record.term_advance,
      term_delivery: record.term_delivery,
      notes: record.notes,
      created_by_name: (record.created_by_name ?? '').trim(),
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
      { product: '', size: '', quantity: 100, rate: 0, amount: 0, image_url: '', images: [] },
    ];
  }

  itemImages(item: QuotationLineItem): string[] {
    if (Array.isArray(item.images) && item.images.length > 0) return item.images;
    return item.image_url ? [item.image_url] : [];
  }

  async onItemImagesSelected(item: QuotationLineItem, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    const current = [...this.itemImages(item)];
    const maxImages = 8;
    const remaining = maxImages - current.length;
    if (remaining <= 0) {
      this.toast.show(`Maximum ${maxImages} images per product item.`, 'error');
      return;
    }
    const batch = files.slice(0, remaining);
    if (files.length > remaining) {
      this.toast.show(`Only adding first ${remaining} image(s) (max ${maxImages} per item).`, 'info');
    }
    let added = 0;
    for (const file of batch) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        this.toast.show(`${file.name}: choose JPEG, PNG, or WebP.`, 'error');
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        this.toast.show(`${file.name}: too large (max 8 MB).`, 'error');
        continue;
      }
      try {
        const dataUrl = await this.compressImageToDataUrl(file);
        current.push(dataUrl);
        added++;
      } catch {
        this.toast.show(`Could not process ${file.name}.`, 'error');
      }
    }
    if (added > 0) {
      item.images = current;
      item.image_url = current[0] || '';
    }
  }

  removeItemImageAt(item: QuotationLineItem, imgIndex: number): void {
    const next = this.itemImages(item).filter((_, idx) => idx !== imgIndex);
    item.images = next;
    item.image_url = next[0] || '';
  }

  clearItemImage(item: QuotationLineItem): void {
    item.images = [];
    item.image_url = '';
  }

  private compressImageToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Read failed'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Decode failed'));
        img.onload = () => {
          const maxSide = 320;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas unavailable'));
            return;
          }
          // Warm cream background so transparent PNGs look crisp on the ivory PDF
          ctx.fillStyle = '#fdfaf5';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          let out = canvas.toDataURL('image/jpeg', 0.72);
          if (out.length > 120_000) {
            out = canvas.toDataURL('image/jpeg', 0.55);
          }
          if (out.length > 195_000) {
            reject(new Error('Compressed image too large'));
            return;
          }
          resolve(out);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  scrollToPreview(): void {
    if (this.editorView() === 'edit') {
      this.editorView.set('preview');
      setTimeout(() => {
        document.getElementById('cratevia-quotation-pdf')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
      return;
    }
    document.getElementById('cratevia-quotation-pdf')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  get subtotal(): number {
    return Math.round(
      this.draft.items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.rate) || 0), 0)
    );
  }

  get discountAmount(): number {
    const t = this.draft.discount_type ?? 'none';
    const v = Math.max(0, Number(this.draft.discount_value) || 0);
    if (t === 'percent') {
      return Math.round(this.subtotal * Math.min(100, v) / 100);
    }
    if (t === 'flat') {
      return Math.round(Math.min(this.subtotal, v));
    }
    return 0;
  }

  get discountPdfLabel(): string {
    const custom = (this.draft.discount_label ?? '').trim();
    const t = this.draft.discount_type ?? 'none';
    const v = Number(this.draft.discount_value) || 0;
    if (custom) return t === 'percent' ? `${custom} (${v}%)` : custom;
    return t === 'percent' ? `Discount (${v}%)` : 'Discount';
  }

  setDiscountType(t: QuotationDiscountType): void {
    this.draft.discount_type = t;
    if (t === 'none') {
      this.draft.discount_value = 0;
    }
  }

  get grandTotal(): number {
    return Math.max(0, this.subtotal - this.discountAmount);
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
      discount_type: this.draft.discount_type ?? 'none',
      discount_value: Number(this.draft.discount_value) || 0,
      discount_label: (this.draft.discount_label ?? '').trim(),
      items: validItems.map(i => {
        const imgs = this.itemImages(i);
        return {
          ...i,
          quantity: Number(i.quantity) || 1,
          rate: Number(i.rate) || 0,
          amount: Math.round((Number(i.quantity) || 1) * (Number(i.rate) || 0) * 100) / 100,
          images: imgs,
          image_url: imgs[0] || '',
        };
      }),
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
      items: [{ product: 'Custom Kraft Paper Bags', size: '10 × 12 × 4 in', quantity: 500, rate: 18, amount: 9000, image_url: '', images: [] }],
      discount_type: 'none',
      discount_value: 0,
      discount_label: '',
      actual_cost: 0,
      extra_expenses: 0,
      term_advance: '50% advance before production begins.',
      term_delivery: '50% after production, before delivery.',
      notes: 'Prices are valid for 14 days from the quotation date. Artwork approval required before production.',
      created_by_name: this.friendlyNameFromLogin(this.auth.username()),
    };
  }
}
