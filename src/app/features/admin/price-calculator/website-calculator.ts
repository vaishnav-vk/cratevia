import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../../core/services/toast.service';

export type WebsiteTierKey = 'static' | 'dynamic_single' | 'dynamic_pro';

interface WebsiteTier {
  key: WebsiteTierKey;
  label: string;
  basePrice: number;
  includedStaticPages: number;
  hostingNote: string;
  summary: string;
}

@Component({
  selector: 'app-website-calculator',
  imports: [FormsModule],
  templateUrl: './website-calculator.html',
  styleUrl: './price-calculator.css',
})
export class WebsiteCalculator {
  private readonly toast = inject(ToastService);

  readonly tiers: WebsiteTier[] = [
    {
      key: 'static',
      label: 'Static Website',
      basePrice: 4999,
      includedStaticPages: 4,
      hostingNote: 'Hosting FREE (domain excluded)',
      summary: '4 standard pages included, +₹250 per extra page.',
    },
    {
      key: 'dynamic_single',
      label: 'Dynamic · Single Admin',
      basePrice: 7999,
      includedStaticPages: 0,
      hostingNote: 'Additional hosting charges apply (domain excluded)',
      summary: 'Single admin dashboard. Extra static pages ₹250; dynamic pages depend on scope.',
    },
    {
      key: 'dynamic_pro',
      label: 'Dynamic · More Features / APIs',
      basePrice: 9999,
      includedStaticPages: 0,
      hostingNote: 'Additional hosting charges apply based on backend/API usage (domain excluded)',
      summary: 'Multiple backend/API integrations & extra features. Starting price.',
    },
  ];

  readonly extraPageRate = 250;
  readonly tierKey = signal<WebsiteTierKey>('static');

  // Static mode uses total pages (min 4 included)
  readonly staticTotalPages = signal(4);

  // Dynamic modes distinguish static add-on pages (₹250) vs dynamic pages (scope-dependent)
  readonly extraStaticPages = signal(0);
  readonly dynamicPagesCount = signal(0);
  readonly dynamicPageEstRate = signal(0);
  readonly hostingEstimate = signal(0);

  readonly copyLabel = signal('Copy quote');
  readonly profitPercent = signal(10);
  readonly profitPresets = [5, 10, 15, 20, 25, 30];

  readonly activeTier = computed(
    () => this.tiers.find(t => t.key === this.tierKey()) ?? this.tiers[0]
  );

  readonly isStatic = computed(() => this.tierKey() === 'static');

  readonly chargeableStaticPages = computed(() => {
    if (this.isStatic()) {
      return Math.max(0, Math.floor(Number(this.staticTotalPages()) || 0) - 4);
    }
    return Math.max(0, Math.floor(Number(this.extraStaticPages()) || 0));
  });

  readonly staticPagesCost = computed(() => this.chargeableStaticPages() * this.extraPageRate);

  readonly dynamicPagesCost = computed(() => {
    if (this.isStatic()) return 0;
    const count = Math.max(0, Math.floor(Number(this.dynamicPagesCount()) || 0));
    const rate = Math.max(0, Number(this.dynamicPageEstRate()) || 0);
    return count * rate;
  });

  readonly hostingCost = computed(() =>
    this.isStatic() ? 0 : Math.max(0, Number(this.hostingEstimate()) || 0)
  );

  readonly hasUnpricedDynamicPages = computed(
    () => !this.isStatic() && Math.max(0, Math.floor(Number(this.dynamicPagesCount()) || 0)) > 0 && (Number(this.dynamicPageEstRate()) || 0) === 0
  );

  readonly estimateTotal = computed(
    () => this.activeTier().basePrice + this.staticPagesCost() + this.dynamicPagesCost() + this.hostingCost()
  );

  readonly quoteText = computed(() => {
    const t = this.activeTier();
    const lines = [
      `Website Estimate — ${t.label}`,
      `Base package: ${this.formatInr(t.basePrice)}${this.isStatic() ? ' (4 standard pages)' : ''}`,
    ];
    if (this.chargeableStaticPages() > 0) {
      lines.push(
        `Additional static pages: ${this.chargeableStaticPages()} × ${this.formatInr(this.extraPageRate)} = ${this.formatInr(this.staticPagesCost())}`
      );
    }
    if (!this.isStatic() && (Number(this.dynamicPagesCount()) || 0) > 0) {
      const cnt = Math.floor(Number(this.dynamicPagesCount()) || 0);
      if (this.dynamicPagesCost() > 0) {
        lines.push(`Dynamic pages/modules (${cnt}): ${this.formatInr(this.dynamicPagesCost())} (est.)`);
      } else {
        lines.push(`Dynamic pages/modules (${cnt}): Price depends on scope`);
      }
    }
    if (this.hostingCost() > 0) {
      lines.push(`Hosting / backend estimate: ${this.formatInr(this.hostingCost())}`);
    }
    lines.push(t.hostingNote);
    const prefix = this.hasUnpricedDynamicPages() || !this.isStatic() ? 'Starting Estimate: ' : 'Total: ';
    lines.push(`${prefix}${this.formatInr(this.estimateTotal())}${this.hasUnpricedDynamicPages() ? '+' : ''}`);
    return lines.join('\n');
  });

  readonly profitBreakdown = computed(() => {
    const baseTotal = this.estimateTotal();
    const pct = Math.max(0, Number(this.profitPercent()) || 0);
    const profitAmount = Math.round(baseTotal * (pct / 100) * 100) / 100;
    const newTotal = Math.round((baseTotal + profitAmount) * 100) / 100;
    return { baseTotal, pct, profitAmount, newTotal };
  });

  selectTier(key: WebsiteTierKey): void {
    this.tierKey.set(key);
    this.copyLabel.set('Copy quote');
  }

  setProfitPercent(val: number | string): void {
    const n = Number(val);
    this.profitPercent.set(Number.isFinite(n) && n >= 0 ? n : 0);
  }

  async copyQuote(el: HTMLTextAreaElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.quoteText());
      this.copyLabel.set('Copied');
      this.toast.show('Website estimate copied!');
    } catch {
      el.select();
      this.copyLabel.set('Text selected, copy it');
    }
  }

  formatInr(value: number): string {
    const n = Number.isFinite(value) ? value : 0;
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }
}
