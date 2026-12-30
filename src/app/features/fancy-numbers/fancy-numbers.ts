import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LiveFancyNumber } from '../../core/models/site.models';
import { SiteContentService } from '../../core/services/site-content.service';
import { ToastService } from '../../core/services/toast.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';

type SortMode = 'pattern_desc' | 'price_asc' | 'price_desc' | 'number_asc' | 'number_desc';
type FormatMode = 'spaced' | 'plain' | 'intl';
type QuoteStyle = 'simple' | 'whatsapp' | 'compact';
type ViewMode = 'cards' | 'table';

interface DigitChunk {
  text: string;
  kind: 'edge' | 'match' | null;
}

@Component({
  selector: 'app-fancy-numbers',
  imports: [RouterLink, ScrollRevealDirective],
  templateUrl: './fancy-numbers.html',
  styleUrl: './fancy-numbers.css',
})
export class FancyNumbersPage implements OnInit {
  readonly site = inject(SiteContentService);
  private readonly toast = inject(ToastService);

  readonly patternOptions = [
    { key: 'mirror', label: 'Mirror', hint: 'ABCCBA / ABBA' },
    { key: 'semi_mirror', label: 'Semi-Mirror', hint: 'ABCABC / ABCBA' },
    { key: 'triple', label: 'Triple', hint: 'e.g. 777' },
    { key: 'quad', label: 'Quad+', hint: 'e.g. 9999' },
    { key: 'abab', label: 'ABAB', hint: 'Repeating' },
    { key: 'pairs', label: 'Pairs', hint: 'AABB' },
    { key: 'sequential', label: 'Sequence', hint: '123 / 987' },
    { key: 'ending_00', label: 'Ends 00', hint: '00 / 000' },
    { key: 'lucky_786', label: '786', hint: 'Contains 786' },
    { key: 'no_4_8', label: 'No 4 / 8', hint: 'Lucky clean' },
  ];

  readonly pricePresets = [
    { label: 'Under ₹5k', min: '', max: '5000' },
    { label: '₹5k–₹10k', min: '5000', max: '10000' },
    { label: '₹10k–₹25k', min: '10000', max: '25000' },
    { label: '₹25k–₹50k', min: '25000', max: '50000' },
    { label: '₹50k+', min: '50000', max: '' },
  ];

  readonly digitSums = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  // Filter signals (full Creativa Numbers suite!)
  readonly searchQuery = signal('');
  readonly containsAll = signal('');
  readonly containsAny = signal('');
  readonly startsWith = signal('');
  readonly endsWith = signal('');
  readonly together = signal('');
  readonly excludeDigits = signal('');
  readonly minPrice = signal('');
  readonly maxPrice = signal('');
  readonly digitSumFilter = signal<number | null>(null);
  readonly selectedPatterns = signal<string[]>([]);
  readonly sortMode = signal<SortMode>('pattern_desc');
  readonly formatMode = signal<FormatMode>('spaced');
  readonly quoteStyle = signal<QuoteStyle>('simple');
  readonly viewMode = signal<ViewMode>('cards');
  readonly drawerOpen = signal(false);
  readonly visibleLimit = signal(24);
  readonly selectedSet = signal<string[]>([]);
  readonly copiedKey = signal('');

  ngOnInit(): void {
    void this.site.loadLiveNumbers();
  }

  readonly activeFilterCount = computed(() => {
    let n = 0;
    if (this.containsAll().trim()) n++;
    if (this.containsAny().trim()) n++;
    if (this.startsWith().trim()) n++;
    if (this.endsWith().trim()) n++;
    if (this.together().trim()) n++;
    if (this.excludeDigits().trim()) n++;
    if (this.minPrice().trim() || this.maxPrice().trim()) n++;
    if (this.digitSumFilter() !== null) n++;
    return n + this.selectedPatterns().length;
  });

  readonly hasAnyFilter = computed(
    () => this.activeFilterCount() > 0 || this.searchQuery().trim().length > 0
  );

  readonly filteredNumbers = computed<LiveFancyNumber[]>(() => {
    const search = this.digitsOnly(this.searchQuery());
    const start = this.digitsOnly(this.startsWith());
    const end = this.digitsOnly(this.endsWith());
    const together = this.digitsOnly(this.together());
    const allReq = this.digitsOnly(this.containsAll());
    const anyChars = this.digitsOnly(this.containsAny());
    const exclChars = this.digitsOnly(this.excludeDigits());
    const minP = this.minPrice().trim() ? Number(this.minPrice()) : null;
    const maxP = this.maxPrice().trim() ? Number(this.maxPrice()) : null;
    const sum = this.digitSumFilter();
    const patterns = this.selectedPatterns();

    const list = this.site.liveNumbers().filter(item => {
      const local = this.localDigits(item.mobile_number);
      if (search && !local.includes(search)) return false;
      if (start && !local.startsWith(start)) return false;
      if (end && !local.endsWith(end)) return false;
      if (together && !local.includes(together)) return false;
      if (allReq && !this.hasAllWithCounts(local, allReq)) return false;
      if (anyChars && ![...anyChars].some(ch => local.includes(ch))) return false;
      if (exclChars && [...exclChars].some(ch => local.includes(ch))) return false;
      if (minP !== null && Number.isFinite(minP) && item.price < minP) return false;
      if (maxP !== null && Number.isFinite(maxP) && item.price > maxP) return false;
      if (sum !== null && item.digit_sum !== sum) return false;
      for (const p of patterns) {
        if (!item.patterns.includes(p)) return false;
      }
      return true;
    });

    const sort = this.sortMode();
    return [...list].sort((a, b) => {
      if (sort === 'price_asc') return a.price - b.price || a.mobile_number.localeCompare(b.mobile_number);
      if (sort === 'price_desc') return b.price - a.price || a.mobile_number.localeCompare(b.mobile_number);
      if (sort === 'number_asc') return a.mobile_number.localeCompare(b.mobile_number);
      if (sort === 'number_desc') return b.mobile_number.localeCompare(a.mobile_number);
      return b.vip_score - a.vip_score || a.price - b.price;
    });
  });

  readonly displayedNumbers = computed(() =>
    this.filteredNumbers().slice(0, this.visibleLimit())
  );

  readonly hasMore = computed(() => this.filteredNumbers().length > this.visibleLimit());

  readonly selectedItems = computed(() => {
    const set = new Set(this.selectedSet());
    return this.site.liveNumbers().filter(item => set.has(item.mobile_number));
  });

  togglePattern(key: string): void {
    this.selectedPatterns.update(curr =>
      curr.includes(key) ? curr.filter(p => p !== key) : [...curr, key]
    );
    this.visibleLimit.set(24);
  }

  applyPreset(min: string, max: string): void {
    if (this.minPrice() === min && this.maxPrice() === max) {
      this.minPrice.set('');
      this.maxPrice.set('');
    } else {
      this.minPrice.set(min);
      this.maxPrice.set(max);
    }
    this.visibleLimit.set(24);
  }

  isPresetActive(min: string, max: string): boolean {
    return this.minPrice() === min && this.maxPrice() === max;
  }

  toggleDigitSum(num: number): void {
    this.digitSumFilter.update(curr => (curr === num ? null : num));
    this.visibleLimit.set(24);
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.containsAll.set('');
    this.containsAny.set('');
    this.startsWith.set('');
    this.endsWith.set('');
    this.together.set('');
    this.excludeDigits.set('');
    this.minPrice.set('');
    this.maxPrice.set('');
    this.digitSumFilter.set(null);
    this.selectedPatterns.set([]);
    this.sortMode.set('pattern_desc');
    this.visibleLimit.set(24);
  }

  toggleSelect(mobileNumber: string): void {
    this.selectedSet.update(list =>
      list.includes(mobileNumber) ? list.filter(n => n !== mobileNumber) : [...list, mobileNumber]
    );
  }

  isSelected(mobileNumber: string): boolean {
    return this.selectedSet().includes(mobileNumber);
  }

  clearSelection(): void {
    this.selectedSet.set([]);
  }

  formatNumber(raw: string): string {
    const mode = this.formatMode();
    if (mode === 'plain') return this.localDigits(raw);
    const local = this.localDigits(raw);
    const grouped = local.length === 10 ? `${local.slice(0, 5)} ${local.slice(5)}` : raw;
    return mode === 'intl' ? `+91 ${grouped}` : grouped;
  }

  digitChunks(raw: string): DigitChunk[] {
    const local = this.localDigits(raw);
    const mask: ('edge' | 'match' | null)[] = Array(local.length).fill(null);

    const mark = (needle: string, kind: 'edge' | 'match') => {
      if (!needle) return;
      let idx = local.indexOf(needle);
      while (idx !== -1) {
        for (let i = idx; i < idx + needle.length; i++) mask[i] = kind;
        idx = local.indexOf(needle, idx + 1);
      }
    };

    const allReq = this.digitsOnly(this.containsAll());
    if (allReq && this.hasAllWithCounts(local, allReq)) {
      const counts = new Int8Array(10);
      for (const ch of allReq) counts[ch.charCodeAt(0) - 48]++;
      for (let i = 0; i < local.length; i++) {
        const c = local.charCodeAt(i) - 48;
        if (counts[c] > 0) {
          mask[i] = 'match';
          counts[c]--;
        }
      }
    }
    mark(this.digitsOnly(this.searchQuery()), 'match');
    mark(this.digitsOnly(this.together()), 'match');
    const st = this.digitsOnly(this.startsWith());
    if (st && local.startsWith(st)) {
      for (let i = 0; i < st.length; i++) mask[i] = 'edge';
    }
    const en = this.digitsOnly(this.endsWith());
    if (en && local.endsWith(en)) {
      for (let i = local.length - en.length; i < local.length; i++) mask[i] = 'edge';
    }

    const mode = this.formatMode();
    const out: DigitChunk[] = [];
    if (mode === 'intl' && local.length === 10) out.push({ text: '+91 ', kind: null });
    for (let i = 0; i < local.length; i++) {
      if (mode !== 'plain' && local.length === 10 && i === 5) {
        out.push({ text: ' ', kind: null });
      }
      out.push({ text: local[i], kind: mask[i] });
    }
    return out;
  }

  formatQuote(item: LiveFancyNumber): string {
    const num = this.formatNumber(item.mobile_number);
    const style = this.quoteStyle();
    if (style === 'whatsapp') return `${num}\nPrice: ${item.price_label}`;
    if (style === 'compact') return `${this.localDigits(item.mobile_number)} - ${item.price}`;
    return `${num} — ${item.price_label}`;
  }

  async copyText(key: string, text: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copiedKey.set(key);
      this.toast.show(`Copied ${label}`);
      setTimeout(() => {
        if (this.copiedKey() === key) this.copiedKey.set('');
      }, 1700);
    } catch {
      this.toast.show('Could not copy to clipboard.', 'error');
    }
  }

  async copyBulkSelected(): Promise<void> {
    const items = this.selectedItems();
    if (items.length === 0) return;
    const text = items.map(i => this.formatQuote(i)).join('\n\n');
    await this.copyText('bulk', text, `${items.length} selected quotes`);
  }

  whatsappReserveUrl(item: LiveFancyNumber): string {
    const raw = (this.site.settings().contact_whatsapp || this.site.settings().contact_phone || '919947002288').replace(/\D/g, '');
    const phone = raw.length === 10 ? `91${raw}` : raw || '919947002288';
    const msg = `Hi Cratevia! I want to reserve this fancy number:\n${this.formatNumber(item.mobile_number)} — ${item.price_label}`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  }

  queryParamsFor(item: LiveFancyNumber): { service: string; number: string; price: string } {
    return {
      service: 'Fancy Mobile Numbers',
      number: item.number_display,
      price: item.price_label,
    };
  }

  sanitizeDigitsInput(event: Event): string {
    return (event.target as HTMLInputElement).value.replace(/[^\d]/g, '').slice(0, 12);
  }

  loadMore(): void {
    this.visibleLimit.update(v => v + 24);
  }

  async refreshLive(): Promise<void> {
    await this.site.loadLiveNumbers(true);
    this.toast.show('Live Cratevia Numbers refreshed.');
  }

  private digitsOnly(v: string): string {
    return v.replace(/\D/g, '');
  }

  private localDigits(raw: string): string {
    const d = this.digitsOnly(raw);
    return d.length === 12 && d.startsWith('91') ? d.slice(2) : d;
  }

  private hasAllWithCounts(digits: string, required: string): boolean {
    const counts = new Int8Array(10);
    for (let i = 0; i < digits.length; i++) counts[digits.charCodeAt(i) - 48]++;
    for (let i = 0; i < required.length; i++) {
      const c = required.charCodeAt(i) - 48;
      if (c < 0 || c > 9) continue;
      counts[c]--;
      if (counts[c] < 0) return false;
    }
    return true;
  }
}
