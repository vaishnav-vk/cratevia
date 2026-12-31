import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PaperBagEstimateResponse,
  PaperBagMeta,
  PaperBagPriceListRow,
} from '../../../core/models/site.models';
import { AdminAuthService } from '../../../core/services/admin-auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { ClothBagCalculator } from './cloth-bag-calculator';
import { WebsiteCalculator } from './website-calculator';

@Component({
  selector: 'app-price-calculator',
  imports: [FormsModule, ClothBagCalculator, WebsiteCalculator],
  templateUrl: './price-calculator.html',
  styleUrl: './price-calculator.css',
})
export class PriceCalculator implements OnInit {
  private readonly auth = inject(AdminAuthService);
  private readonly toast = inject(ToastService);

  readonly activeSection = signal<'paper' | 'cloth' | 'website'>('paper');
  readonly loadingMeta = signal(true);
  readonly calculating = signal(false);
  readonly loadError = signal('');

  readonly sizes = signal<string[]>([]);
  readonly customSizeLabel = signal('Custom size');
  readonly presetQuantities = signal<number[]>([500, 1000, 2000, 5000, 10000]);
  readonly minQty = signal(500);
  readonly blockCharge = signal(1850);
  readonly priceList = signal<PaperBagPriceListRow[]>([]);

  // Selection state matching Paper_Bag_Price_Calculator.html
  readonly selectedSize = signal('10x12x4');
  readonly qty = signal(500);
  readonly customQtyInput = signal('');
  readonly selectedTypeIndex = signal(0);
  readonly customTypeIndex = signal(0);
  readonly colorPrint = signal(true);
  readonly gold = signal(false);
  readonly bufferPerBag = signal(2.5);
  readonly bufferPresets = [0, 2, 2.5, 3];
  readonly unit = signal<'inch' | 'cm'>('inch');
  readonly width = signal<string>('');
  readonly height = signal<string>('');
  readonly gusset = signal<string>('');

  // Server-calculated response (selling prices and totals only)
  readonly estimate = signal<PaperBagEstimateResponse | null>(null);
  readonly copyLabel = signal('Copy quote');

  // Price list collapsed by default (opens on click)
  readonly showPriceList = signal(false);

  // Profit Estimator — auto-uses live estimate total from above + desired profit %
  readonly profitPercent = signal<number>(10);
  readonly profitPresets = [5, 10, 15, 20, 25, 30];

  readonly isCustom = computed(() => this.selectedSize() === this.customSizeLabel());
  readonly allSizeChips = computed(() => [...this.sizes(), this.customSizeLabel()]);
  readonly okQty = computed(() => this.qty() >= this.minQty());
  readonly selectedOption = computed(() => this.estimate()?.selected ?? null);
  readonly goldIncluded = computed(() => Boolean(this.selectedOption()?.gold_printed));
  readonly goldButtonLabel = computed(() => {
    if (this.goldIncluded()) return 'Gold block included';
    return this.gold() ? 'Golden foiling added' : 'Add golden foiling';
  });

  readonly headlineText = computed(() => {
    const est = this.estimate();
    if (!est) return this.loadingMeta() ? 'Calculating...' : '—';
    if (est.is_custom && !est.sized) return 'Enter width, height and gusset';
    if (!est.ok_qty) return `Minimum ${est.min_qty} pieces`;
    if (!est.selected) return 'Select a bag type';
    return (est.is_custom ? '≈ ' : '') + this.formatInr(est.selected.total);
  });

  readonly profitBreakdown = computed(() => {
    const est = this.estimate();
    const sel = est?.selected;
    if (!est || !sel || !est.ok_qty || (est.is_custom && !est.sized)) return null;
    const baseTotal = sel.total;
    const pct = Math.max(0, Number(this.profitPercent()) || 0);
    const profitAmount = Math.round(baseTotal * (pct / 100) * 100) / 100;
    const newTotal = Math.round((baseTotal + profitAmount) * 100) / 100;
    const newPerBag = est.qty > 0 ? Math.round((newTotal / est.qty) * 100) / 100 : 0;
    return { baseTotal, pct, profitAmount, newTotal, newPerBag };
  });

  private reqSeq = 0;

  async ngOnInit(): Promise<void> {
    await this.loadMetaAndEstimate();
  }

  async loadMetaAndEstimate(): Promise<void> {
    this.loadingMeta.set(true);
    this.loadError.set('');
    try {
      const meta: PaperBagMeta = await this.auth.getPaperBagMeta(this.bufferPerBag());
      this.sizes.set(meta.sizes);
      this.customSizeLabel.set(meta.custom_size_label);
      this.presetQuantities.set(meta.preset_quantities);
      this.minQty.set(meta.min_qty);
      this.blockCharge.set(meta.block_charge);
      this.priceList.set(meta.price_list);
      if (!meta.sizes.includes(this.selectedSize()) && meta.sizes.length > 0) {
        this.selectedSize.set(meta.sizes[0]);
      }
      await this.refreshEstimate();
    } catch {
      this.loadError.set('Could not load paper bag pricing from the server.');
    } finally {
      this.loadingMeta.set(false);
    }
  }

  selectSize(size: string): void {
    this.selectedSize.set(size);
    if (size !== this.customSizeLabel()) {
      this.selectedTypeIndex.set(0);
    }
    void this.refreshEstimate();
  }

  selectUnit(u: 'inch' | 'cm'): void {
    this.unit.set(u);
    void this.refreshEstimate();
  }

  onDimChange(field: 'w' | 'h' | 'g', value: string): void {
    if (field === 'w') this.width.set(value);
    if (field === 'h') this.height.set(value);
    if (field === 'g') this.gusset.set(value);
    void this.refreshEstimate();
  }

  selectPresetQty(n: number): void {
    this.qty.set(n);
    this.customQtyInput.set('');
    void this.refreshEstimate();
  }

  onCustomQtyInput(value: string): void {
    this.customQtyInput.set(value);
    const parsed = Math.max(0, Math.floor(Number(value) || 0));
    this.qty.set(parsed);
    void this.refreshEstimate();
  }

  selectType(idx: number): void {
    if (!this.okQty()) return;
    if (this.isCustom()) {
      this.customTypeIndex.set(idx);
    } else {
      this.selectedTypeIndex.set(idx);
    }
    void this.refreshEstimate();
  }

  toggleColorPrint(): void {
    this.colorPrint.update(v => !v);
    void this.refreshEstimate();
  }

  toggleGold(): void {
    if (this.goldIncluded()) return;
    this.gold.update(v => !v);
    void this.refreshEstimate();
  }

  async setBuffer(value: number): Promise<void> {
    this.bufferPerBag.set(value);
    const meta = await this.auth.getPaperBagMeta(value).catch(() => null);
    if (meta) this.priceList.set(meta.price_list);
    await this.refreshEstimate();
  }

  setProfitPercent(val: number | string): void {
    const n = Number(val);
    this.profitPercent.set(Number.isFinite(n) && n >= 0 ? n : 0);
  }

  async refreshEstimate(): Promise<void> {
    const seq = ++this.reqSeq;
    this.calculating.set(true);
    this.copyLabel.set('Copy quote');
    const custom = this.isCustom();
    const selIndex = custom ? this.customTypeIndex() : this.selectedTypeIndex();

    try {
      const res = await this.auth.estimatePaperBag({
        size: this.selectedSize(),
        qty: this.qty(),
        gold: this.gold(),
        color_print: this.colorPrint(),
        buffer_per_bag: this.bufferPerBag(),
        unit: this.unit(),
        width: custom ? (Number(this.width()) || 0) : null,
        height: custom ? (Number(this.height()) || 0) : null,
        gusset: custom ? (Number(this.gusset()) || 0) : null,
        selected_index: selIndex,
      });
      if (seq !== this.reqSeq) return;
      this.estimate.set(res);
    } catch {
      if (seq === this.reqSeq) {
        this.toast.show('Could not calculate estimate right now.', 'error');
      }
    } finally {
      if (seq === this.reqSeq) {
        this.calculating.set(false);
      }
    }
  }

  async copyQuote(textareaEl: HTMLTextAreaElement): Promise<void> {
    const text = this.estimate()?.quote_text ?? '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      this.copyLabel.set('Copied');
      this.toast.show('Quote copied to clipboard.');
    } catch {
      textareaEl.select();
      this.copyLabel.set('Text selected, copy it');
    }
  }

  formatInr(value: number): string {
    const n = Number.isFinite(value) ? value : 0;
    const hasFrac = Math.abs(n % 1) > 1e-6;
    return (
      '₹' +
      n.toLocaleString('en-IN', {
        minimumFractionDigits: hasFrac ? 2 : 0,
        maximumFractionDigits: 2,
      })
    );
  }

  formatCount(n: number): string {
    return n.toLocaleString('en-IN');
  }

  oneTimeChargeLabel(row: PaperBagPriceListRow): string {
    if (row.screen_charge) return `${this.formatInr(row.screen_charge)} screen`;
    if (row.gold_printed) return `${this.formatInr(this.blockCharge())} block`;
    return 'None';
  }
}
