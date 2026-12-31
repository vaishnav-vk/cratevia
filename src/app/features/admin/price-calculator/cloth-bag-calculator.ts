import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ClothBagEstimateResponse,
  ClothBagMeta,
  ClothBagPriceListRow,
} from '../../../core/models/site.models';
import { AdminAuthService } from '../../../core/services/admin-auth.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-cloth-bag-calculator',
  imports: [FormsModule],
  templateUrl: './cloth-bag-calculator.html',
  styleUrl: './price-calculator.css',
})
export class ClothBagCalculator implements OnInit {
  readonly auth = inject(AdminAuthService);
  private readonly toast = inject(ToastService);

  readonly loading = signal(true);
  readonly calculating = signal(false);
  readonly loadError = signal('');

  readonly sizes = signal<string[]>([]);
  readonly presetQuantities = signal<number[]>([50, 100, 250, 500, 1000]);
  readonly minQty = signal(50);
  readonly boardCharge = signal(500);
  readonly courierNote = signal('Courier charge added when bags are ready');
  readonly priceList = signal<ClothBagPriceListRow[]>([]);

  readonly selectedSize = signal('22x25x10 cm');
  readonly variantIndex = signal(0);
  readonly qty = signal(50);
  readonly customQtyInput = signal('');
  readonly printType = signal<'none' | 'single' | 'multi'>('single');
  readonly sides = signal<number>(1);
  readonly bufferPerBag = signal(0);
  readonly bufferPresets = [0, 2, 2.5, 3];

  readonly estimate = signal<ClothBagEstimateResponse | null>(null);
  readonly copyLabel = signal('Copy quote');
  readonly showPriceList = signal(false);

  // Super Admin only markup setting (never fetched or rendered for company_admin!)
  readonly ownerMarkup = signal<number>(0);
  readonly savingMarkup = signal(false);

  // Profit Estimator (auto-pulled from live Estimate Total)
  readonly profitPercent = signal<number>(10);
  readonly profitPresets = [5, 10, 15, 20, 25, 30];

  readonly okQty = computed(() => this.qty() >= this.minQty());
  readonly selectedOption = computed(() => this.estimate()?.selected ?? null);

  readonly headlineText = computed(() => {
    const est = this.estimate();
    if (!est) return this.loading() ? 'Calculating...' : '—';
    if (!est.ok_qty) return `Minimum ${est.min_qty} pieces`;
    if (!est.selected) return 'Select a bag';
    return this.formatInr(est.selected.total);
  });

  readonly profitBreakdown = computed(() => {
    const est = this.estimate();
    const sel = est?.selected;
    if (!est || !sel || !est.ok_qty) return null;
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
    if (this.auth.isSuperAdmin()) {
      try {
        const s = await this.auth.getClothBagSettings();
        this.ownerMarkup.set(s.markup_per_bag);
      } catch {
        // Ignore gracefully
      }
    }
  }

  async loadMetaAndEstimate(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    try {
      const meta: ClothBagMeta = await this.auth.getClothBagMeta(this.bufferPerBag());
      this.sizes.set(meta.sizes);
      this.presetQuantities.set(meta.preset_quantities);
      this.minQty.set(meta.min_qty);
      this.boardCharge.set(meta.board_charge);
      this.courierNote.set(meta.courier_note);
      this.priceList.set(meta.price_list);
      if (!meta.sizes.includes(this.selectedSize()) && meta.sizes.length > 0) {
        this.selectedSize.set(meta.sizes[0]);
      }
      await this.refreshEstimate();
    } catch {
      this.loadError.set('Could not load cloth bag pricing from the server.');
    } finally {
      this.loading.set(false);
    }
  }

  selectSize(size: string): void {
    this.selectedSize.set(size);
    this.variantIndex.set(0);
    void this.refreshEstimate();
  }

  selectVariant(idx: number): void {
    if (!this.okQty()) return;
    this.variantIndex.set(idx);
    void this.refreshEstimate();
  }

  selectPresetQty(n: number): void {
    this.qty.set(n);
    this.customQtyInput.set('');
    void this.refreshEstimate();
  }

  onCustomQtyInput(value: string): void {
    this.customQtyInput.set(value);
    this.qty.set(Math.max(0, Math.floor(Number(value) || 0)));
    void this.refreshEstimate();
  }

  selectPrintType(type: 'none' | 'single' | 'multi'): void {
    this.printType.set(type);
    if (type === 'none') {
      this.sides.set(0);
    } else if (this.sides() === 0) {
      this.sides.set(1);
    }
    void this.refreshEstimate();
  }

  selectSides(count: number): void {
    this.sides.set(count);
    if (count === 0) {
      this.printType.set('none');
    } else if (this.printType() === 'none') {
      this.printType.set('single');
    }
    void this.refreshEstimate();
  }

  async setBuffer(value: number): Promise<void> {
    this.bufferPerBag.set(value);
    const meta = await this.auth.getClothBagMeta(value).catch(() => null);
    if (meta) this.priceList.set(meta.price_list);
    await this.refreshEstimate();
  }

  async saveOwnerMarkup(): Promise<void> {
    if (!this.auth.isSuperAdmin()) return;
    this.savingMarkup.set(true);
    try {
      const val = Math.max(0, Number(this.ownerMarkup()) || 0);
      const saved = await this.auth.updateClothBagSettings(val);
      this.ownerMarkup.set(saved.markup_per_bag);
      await this.loadMetaAndEstimate();
      this.toast.show('Cloth bag markup updated.');
    } catch {
      this.toast.show('Could not update markup setting.', 'error');
    } finally {
      this.savingMarkup.set(false);
    }
  }

  setProfitPercent(val: number | string): void {
    const n = Number(val);
    this.profitPercent.set(Number.isFinite(n) && n >= 0 ? n : 0);
  }

  async refreshEstimate(): Promise<void> {
    const seq = ++this.reqSeq;
    this.calculating.set(true);
    this.copyLabel.set('Copy quote');
    try {
      const res = await this.auth.estimateClothBag({
        size: this.selectedSize(),
        qty: this.qty(),
        variant_index: this.variantIndex(),
        print_type: this.printType(),
        sides: this.sides(),
        buffer_per_bag: this.bufferPerBag(),
      });
      if (seq !== this.reqSeq) return;
      this.estimate.set(res);
    } catch {
      if (seq === this.reqSeq) {
        this.toast.show('Could not calculate cloth bag estimate.', 'error');
      }
    } finally {
      if (seq === this.reqSeq) {
        this.calculating.set(false);
      }
    }
  }

  async copyQuote(el: HTMLTextAreaElement): Promise<void> {
    const text = this.estimate()?.quote_text ?? '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      this.copyLabel.set('Copied');
      this.toast.show('Quote copied to clipboard.');
    } catch {
      el.select();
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
}
