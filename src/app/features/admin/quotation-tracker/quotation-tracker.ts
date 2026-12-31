import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  QUOTATION_STAGES,
  QuotationRecord,
  QuotationStageMeta,
  QuotationStatus,
} from '../../../core/models/site.models';
import { AdminAuthService } from '../../../core/services/admin-auth.service';
import { ToastService } from '../../../core/services/toast.service';

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

@Component({
  selector: 'app-quotation-tracker',
  imports: [FormsModule],
  templateUrl: './quotation-tracker.html',
  styleUrl: './quotation-tracker.css',
})
export class QuotationTracker implements OnInit {
  readonly auth = inject(AdminAuthService);
  private readonly toast = inject(ToastService);

  readonly stages = QUOTATION_STAGES;
  readonly quotations = signal<QuotationRecord[]>([]);
  readonly loading = signal(false);
  readonly activeFilter = signal<'all' | 'draft' | QuotationStatus>('all');
  readonly creatorFilter = signal<string>('all');
  readonly searchQuery = signal('');
  readonly expandedHistoryId = signal<number | null>(null);
  readonly stageNote = signal<Record<number, string>>({});

  readonly creatorOptions = computed(() => {
    const names = new Set(
      this.quotations()
        .map(q => (q.created_by || '').trim())
        .filter(Boolean)
    );
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  });

  ngOnInit(): void {
    void this.loadQuotations();
  }

  async loadQuotations(): Promise<void> {
    this.loading.set(true);
    try {
      this.quotations.set(await this.auth.listQuotations(true));
    } catch {
      this.toast.show('Could not load quotation tracker.', 'error');
    } finally {
      this.loading.set(false);
    }
  }

  isMine(createdBy: string): boolean {
    const me = this.auth.username().trim().toLowerCase();
    return !!me && (createdBy || '').trim().toLowerCase() === me;
  }

  countByStage(stage: QuotationStatus): number {
    const cf = this.creatorFilter();
    return this.quotations().filter(q => {
      if (cf !== 'all' && (q.created_by || '').trim() !== cf) return false;
      return this.normalizedStage(q.status) === stage;
    }).length;
  }

  readonly filteredQuotations = computed(() => {
    const f = this.activeFilter();
    const cf = this.creatorFilter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.quotations().filter(item => {
      if (cf !== 'all' && (item.created_by || '').trim() !== cf) return false;
      if (f !== 'all' && this.normalizedStage(item.status) !== f) return false;
      if (!q) return true;
      return (
        item.bill_number.toLowerCase().includes(q) ||
        item.client_name.toLowerCase().includes(q) ||
        item.client_phone.toLowerCase().includes(q) ||
        (item.created_by || '').toLowerCase().includes(q)
      );
    });
  });

  normalizedStage(status: QuotationStatus): QuotationStatus {
    if (status === 'sent') return 'quotation_sent';
    if (status === 'approved') return 'advance_received';
    return status;
  }

  stageIndex(status: QuotationStatus): number {
    const norm = this.normalizedStage(status);
    return this.stages.findIndex(s => s.key === norm);
  }

  stageProgressPct(status: QuotationStatus): number {
    const idx = this.stageIndex(status);
    if (idx < 0) return 0;
    return Math.round(((idx + 1) / this.stages.length) * 100);
  }

  nextStage(status: QuotationStatus): QuotationStageMeta | null {
    const idx = this.stageIndex(status);
    if (idx < 0) return this.stages[0];
    return idx + 1 < this.stages.length ? this.stages[idx + 1] : null;
  }

  stageLabel(status: string): string {
    if (status === 'draft') return 'Draft';
    if (status === 'sent') return 'Quotation Sent';
    if (status === 'approved') return '50% Advance Received';
    if (status === 'rejected') return 'Cancelled / Rejected';
    return this.stages.find(s => s.key === status)?.label ?? status;
  }

  async moveToStage(record: QuotationRecord, stage: QuotationStatus): Promise<void> {
    const note = (this.stageNote()[record.id] ?? '').trim();
    try {
      const updated = await this.auth.updateQuotationStatus(record.id, stage, note);
      this.quotations.update(list => list.map(q => (q.id === record.id ? updated : q)));
      if (note) {
        this.stageNote.update(map => ({ ...map, [record.id]: '' }));
      }
      this.toast.show(`${record.bill_number} → ${this.stageLabel(stage)}`);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'error' in err
          ? (err as { error?: { detail?: string } }).error?.detail
          : undefined;
      this.toast.show(msg || 'Could not update quotation progress.', 'error');
    }
  }

  setNote(id: number, value: string): void {
    this.stageNote.update(map => ({ ...map, [id]: value }));
  }

  toggleHistory(id: number): void {
    this.expandedHistoryId.update(curr => (curr === id ? null : id));
  }

  whatsappStatusUrl(record: QuotationRecord): string {
    const raw = (record.client_phone || '').replace(/\D/g, '');
    const phone = raw.length === 10 ? `91${raw}` : raw;
    const msg = `Hi ${record.client_name || 'there'}, update on your CRATEVIA quotation ${record.bill_number}:\nCurrent Stage: ${this.stageLabel(record.status)}\nTotal: ${this.formatInr(record.grand_total)}\nThank you!`;
    return phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  formatInr(val: number): string {
    return INR.format(Number.isFinite(val) ? val : 0);
  }

  formatTimestamp(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
