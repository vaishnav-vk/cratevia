import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ExpenseItem,
  ExpensePayload,
  FinanceSummary,
} from '../../../core/models/site.models';
import { AdminAuthService } from '../../../core/services/admin-auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmModal } from '../../../shared/confirm-modal/confirm-modal';

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

@Component({
  selector: 'app-expense-dashboard',
  imports: [FormsModule, ConfirmModal],
  templateUrl: './expense-dashboard.html',
  styleUrl: './expense-dashboard.css',
})
export class ExpenseDashboard implements OnInit {
  readonly auth = inject(AdminAuthService);
  private readonly toast = inject(ToastService);

  readonly categories = [
    'Manufacturer',
    'Transport / Shipping',
    'Screen / Die / Block',
    'Packaging Material',
    'Marketing / Ads',
    'Office / Misc',
  ];

  readonly summary = signal<FinanceSummary | null>(null);
  readonly loading = signal(false);
  readonly showExpenseForm = signal(false);
  readonly savingExpense = signal(false);
  readonly categoryFilter = signal('all');
  readonly deleteCandidate = signal<ExpenseItem | null>(null);

  draft: ExpensePayload = this.emptyDraft();

  readonly filteredExpenses = computed(() => {
    const list = this.summary()?.expenses ?? [];
    const cat = this.categoryFilter();
    return cat === 'all' ? list : list.filter(e => e.category === cat);
  });

  readonly stageRows = computed(() => {
    const map = this.summary()?.stage_breakdown ?? {};
    const maxQuoted = Math.max(1, ...Object.values(map).map(v => v.quoted));
    const labels: Record<string, string> = {
      draft: 'Draft',
      sent: 'Quotation Sent',
      quotation_sent: 'Quotation Sent',
      advance_received: '50% Advance Paid',
      in_manufacturing: 'In Manufacturing',
      balance_received: 'Balance 50% Paid',
      dispatched: 'Dispatched',
      closed: 'Delivered & Closed',
      approved: 'Approved',
      rejected: 'Rejected',
    };
    return Object.entries(map).map(([key, v]) => ({
      key,
      label: labels[key] ?? key,
      ...v,
      pct: Math.round((v.quoted / maxQuoted) * 100),
    }));
  });

  readonly categoryRows = computed(() => {
    const map = this.summary()?.category_breakdown ?? {};
    const total = Math.max(1, this.summary()?.total_expenses ?? 1);
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount]) => ({
        category,
        amount,
        pct: Math.round((amount / total) * 100),
      }));
  });

  ngOnInit(): void {
    void this.loadSummary();
  }

  async loadSummary(): Promise<void> {
    this.loading.set(true);
    try {
      this.summary.set(await this.auth.getFinanceSummary());
    } catch {
      this.toast.show('Could not load expense dashboard.', 'error');
    } finally {
      this.loading.set(false);
    }
  }

  async saveExpense(): Promise<void> {
    if (!this.draft.title.trim() || !(Number(this.draft.amount) > 0)) {
      this.toast.show('Enter an expense title and positive amount.', 'error');
      return;
    }
    this.savingExpense.set(true);
    try {
      await this.auth.createExpense({
        ...this.draft,
        title: this.draft.title.trim(),
        amount: Math.round(Number(this.draft.amount)),
      });
      this.draft = this.emptyDraft();
      this.showExpenseForm.set(false);
      await this.loadSummary();
      this.toast.show('Expense recorded.');
    } catch {
      this.toast.show('Could not save expense.', 'error');
    } finally {
      this.savingExpense.set(false);
    }
  }

  async confirmDeleteExpense(): Promise<void> {
    const target = this.deleteCandidate();
    if (!target) return;
    this.deleteCandidate.set(null);
    try {
      await this.auth.deleteExpense(target.id);
      await this.loadSummary();
      this.toast.show(`Deleted expense "${target.title}".`);
    } catch {
      this.toast.show('Could not delete expense.', 'error');
    }
  }

  marginPct(quoted: number, profit: number): string {
    if (!quoted) return '0%';
    return `${((profit / quoted) * 100).toFixed(1)}%`;
  }

  stageLabel(st: string): string {
    const labels: Record<string, string> = {
      draft: 'Draft',
      sent: 'Sent',
      quotation_sent: 'Sent',
      advance_received: 'Advance Paid',
      in_manufacturing: 'Manufacturing',
      balance_received: 'Balance Paid',
      dispatched: 'Dispatched',
      closed: 'Closed',
      approved: 'Approved',
      rejected: 'Rejected',
    };
    return labels[st] ?? st;
  }

  formatInr(val: number): string {
    return INR.format(Number.isFinite(val) ? val : 0);
  }

  private emptyDraft(): ExpensePayload {
    return {
      title: '',
      category: 'Manufacturer',
      amount: 0,
      expense_date: new Date().toISOString().slice(0, 10),
      quotation_bill_no: '',
      notes: '',
    };
  }
}
