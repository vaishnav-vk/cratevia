import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  ClothBagEstimateResponse,
  PaperBagEstimateResponse,
  ServiceItem,
} from '../../core/models/site.models';
import { SiteContentService } from '../../core/services/site-content.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';

type BagModalKind = 'paper' | 'cloth' | 'courier';

@Component({
  selector: 'app-services',
  imports: [RouterLink, FormsModule, ScrollRevealDirective],
  templateUrl: './services.html',
  styleUrl: './services.css',
})
export class Services implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly site = inject(SiteContentService);
  readonly selectedCategory = signal('All');
  readonly selectedWorkCategory = signal('All');

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const q = (params.get('quote') || '').toLowerCase();
      if (q === 'paper' || q === 'paper-bags') this.openBagModal('paper', 'Paper Bags');
      else if (q === 'cloth' || q === 'cloth-bags') this.openBagModal('cloth', 'Cloth Bags');
      else if (q === 'courier' || q === 'courier-bags') this.openBagModal('courier', 'Courier Bags');
      else if (q === 'website' || q === 'websites') this.openWebsiteModal();
    });
  }

  // Bag quote popup state (Paper Bags / Cloth Bags / Courier Bags)
  readonly bagModalKind = signal<BagModalKind | null>(null);
  readonly bagTitle = signal('');
  readonly bagSize = signal('10x12x4');
  readonly bagCustomSize = signal('');
  readonly bagQty = signal<number>(500);
  readonly bagPrint = signal<'single' | 'multi' | 'none'>('single');
  readonly bagEstimating = signal(false);
  readonly bagEstimateTotal = signal<number | null>(null);
  readonly bagEstimateNote = signal('');
  private estimateSeq = 0;

  readonly paperSizes = ['8x8x3', '9x8x4', '10x12x4', '13x13x4', '14x10x4', '15x12x4', '27x12x38 cm', 'Custom size'];
  readonly clothSizes = ['22x25x10 cm', '8x10', '11x14', '14x16', '17x17', '14x16 (GSM)', '4x4', 'Custom size'];
  readonly courierSizes = ['6x8 in', '8x10 in', '10x12 in', '12x16 in', '14x18 in', 'Custom size'];

  readonly activeBagSizes = computed(() => {
    const k = this.bagModalKind();
    if (k === 'paper') return this.paperSizes;
    if (k === 'cloth') return this.clothSizes;
    return this.courierSizes;
  });

  readonly activeQtyPresets = computed(() =>
    this.bagModalKind() === 'cloth' ? [50, 100, 250, 500, 1000] : [500, 1000, 2000, 5000]
  );

  readonly activeMinQty = computed(() => (this.bagModalKind() === 'cloth' ? 50 : 500));

  // Website customizer modal state
  readonly websiteModalOpen = signal(false);
  readonly webPackages = [
    {
      key: 'static' as const,
      badge: 'Free Hosting',
      title: 'Static Website',
      price: 4999,
      suffix: '',
      subtitle: '4 standard pages included · Hosting FREE (domain excluded).',
      features: [
        '4 standard pages included',
        'Hosting FREE (domain excluded)',
        'Additional pages: ₹250 / page',
        'Mobile-responsive modern UI',
      ],
    },
    {
      key: 'dynamic_single' as const,
      badge: 'Most Popular',
      title: 'Dynamic · Single Admin',
      price: 7999,
      suffix: '+',
      subtitle: 'Single admin dashboard · Hosting extra by usage (domain excluded).',
      features: [
        'Single admin dashboard included',
        'Hosting extra based on usage',
        'Static add-on pages: ₹250 / page',
        'Dynamic pages priced by scope',
      ],
    },
    {
      key: 'dynamic_pro' as const,
      badge: 'Custom APIs',
      title: 'Dynamic · Advanced',
      price: 9999,
      suffix: '+',
      subtitle: 'Heavy backend calls, APIs & extra features · Hosting extra.',
      features: [
        'Multiple backend / API integrations',
        'Hosting extra based on usage',
        'Static add-on pages: ₹250 / page',
        'Custom modules & calculators',
      ],
    },
  ];

  readonly calcTier = signal<'static' | 'dynamic_single' | 'dynamic_pro'>('static');
  readonly calcPages = signal<number>(4);

  readonly calcActivePkg = computed(
    () => this.webPackages.find(p => p.key === this.calcTier()) ?? this.webPackages[0]
  );

  readonly calcExtraStaticPages = computed(() => {
    const p = Math.max(0, Math.floor(Number(this.calcPages()) || 0));
    return this.calcTier() === 'static' ? Math.max(0, p - 4) : p;
  });

  readonly calcTotal = computed(
    () => this.calcActivePkg().price + this.calcExtraStaticPages() * 250
  );

  readonly calcWaMessage = computed(() => {
    const pkg = this.calcActivePkg();
    const extra = this.calcExtraStaticPages();
    const pageNote =
      pkg.key === 'static'
        ? `${Math.max(4, Math.floor(Number(this.calcPages()) || 4))} pages`
        : `${extra} extra static page(s)`;
    const hostingNote =
      pkg.key === 'static'
        ? 'Free hosting, domain excluded'
        : 'Hosting extra by usage, domain excluded';
    return `Hi Cratevia! I'm interested in the ${pkg.title} package (${pageNote}). Estimated starting price: ${this.formatInr(this.calcTotal())}${pkg.suffix} (${hostingNote}).`;
  });

  readonly categories = computed(() => {
    const cats = new Set<string>(['All']);
    for (const s of this.site.services()) {
      if (s.category) cats.add(s.category);
    }
    return Array.from(cats);
  });

  readonly filteredServices = computed(() => {
    const cat = this.selectedCategory();
    if (cat === 'All') return this.site.services();
    return this.site.services().filter(s => s.category === cat);
  });

  selectCategory(cat: string): void {
    this.selectedCategory.set(cat);
  }

  readonly workCategories = computed(() => {
    const cats = new Set<string>(['All']);
    for (const item of this.site.portfolio()) {
      if (item.category) cats.add(item.category);
    }
    return Array.from(cats);
  });

  readonly filteredProjects = computed(() => {
    const cat = this.selectedWorkCategory();
    if (cat === 'All') return this.site.portfolio();
    return this.site.portfolio().filter(p => p.category === cat);
  });

  selectWorkCategory(cat: string): void {
    this.selectedWorkCategory.set(cat);
  }

  bagKindFor(service: ServiceItem): BagModalKind | null {
    const text = `${service.title} ${service.slug}`.toLowerCase();
    if (text.includes('paper bag') || text.includes('paper-bag')) return 'paper';
    if (text.includes('cloth bag') || text.includes('cloth-bag')) return 'cloth';
    if (text.includes('courier bag') || text.includes('courier-bag')) return 'courier';
    return null;
  }

  isWebsiteAutomation(service: ServiceItem): boolean {
    const text = `${service.title} ${service.slug}`.toLowerCase();
    return text.includes('website') || text.includes('automation');
  }

  openBagModal(kind: BagModalKind, title: string): void {
    this.bagModalKind.set(kind);
    this.bagTitle.set(title);
    this.bagCustomSize.set('');
    this.bagEstimateTotal.set(null);
    this.bagEstimateNote.set('');
    if (kind === 'paper') {
      this.bagSize.set('10x12x4');
      this.bagQty.set(500);
      this.bagPrint.set('single');
    } else if (kind === 'cloth') {
      this.bagSize.set('22x25x10 cm');
      this.bagQty.set(50);
      this.bagPrint.set('single');
    } else {
      this.bagSize.set('10x12 in');
      this.bagQty.set(500);
      this.bagPrint.set('none');
    }
    void this.refreshBagEstimate();
  }

  closeBagModal(): void {
    this.bagModalKind.set(null);
  }

  onBagSizeChange(size: string): void {
    this.bagSize.set(size);
    void this.refreshBagEstimate();
  }

  onBagQtyChange(val: number | string): void {
    this.bagQty.set(Math.max(0, Math.floor(Number(val) || 0)));
    void this.refreshBagEstimate();
  }

  onBagPrintChange(p: 'single' | 'multi' | 'none'): void {
    this.bagPrint.set(p);
    void this.refreshBagEstimate();
  }

  async refreshBagEstimate(): Promise<void> {
    const kind = this.bagModalKind();
    if (!kind || kind === 'courier' || this.bagSize() === 'Custom size') {
      this.bagEstimateTotal.set(null);
      this.bagEstimateNote.set(
        kind === 'courier'
          ? 'Exact price confirmed on WhatsApp.'
          : 'Custom size — we will confirm the exact rate on WhatsApp.'
      );
      return;
    }
    const qty = this.bagQty();
    const min = this.activeMinQty();
    if (qty < min) {
      this.bagEstimateTotal.set(null);
      this.bagEstimateNote.set(`Minimum quantity is ${min} pcs.`);
      return;
    }

    const seq = ++this.estimateSeq;
    this.bagEstimating.set(true);
    try {
      if (kind === 'paper') {
        const res = await firstValueFrom(
          this.http.post<PaperBagEstimateResponse>('/api/public/paper-bag-estimate', {
            size: this.bagSize(),
            qty,
            gold: false,
            color_print: this.bagPrint() !== 'none',
            buffer_per_bag: 2.5,
            unit: 'inch',
            selected_index: 0,
          })
        );
        if (seq !== this.estimateSeq) return;
        this.bagEstimateTotal.set(res.selected?.total ?? null);
        this.bagEstimateNote.set(res.selected ? `${this.formatInr(res.selected.selling_price)} / bag` : '');
      } else {
        const res = await firstValueFrom(
          this.http.post<ClothBagEstimateResponse>('/api/public/cloth-bag-estimate', {
            size: this.bagSize(),
            qty,
            variant_index: 0,
            print_type: this.bagPrint(),
            sides: this.bagPrint() === 'none' ? 0 : 1,
            buffer_per_bag: 0,
          })
        );
        if (seq !== this.estimateSeq) return;
        this.bagEstimateTotal.set(res.selected?.total ?? null);
        this.bagEstimateNote.set(res.courier_note);
      }
    } catch {
      if (seq === this.estimateSeq) {
        this.bagEstimateTotal.set(null);
        this.bagEstimateNote.set('We will share the exact price on WhatsApp.');
      }
    } finally {
      if (seq === this.estimateSeq) this.bagEstimating.set(false);
    }
  }

  sendBagQuoteOnWhatsapp(): void {
    const qty = this.bagQty();
    const sizeLabel =
      this.bagSize() === 'Custom size'
        ? this.bagCustomSize().trim() || 'Custom size'
        : this.bagSize();
    const est = this.bagEstimateTotal();
    const parts = [
      `Hi Cratevia! I would like a quote for ${this.bagTitle()}.`,
      `Size: ${sizeLabel}`,
      `Quantity: ${qty.toLocaleString('en-IN')} pcs`,
    ];
    if (this.bagModalKind() !== 'courier') {
      parts.push(
        `Print: ${this.bagPrint() === 'none' ? 'Plain (no print)' : this.bagPrint() === 'single' ? 'Single colour' : 'Multi colour'}`
      );
    }
    if (est !== null) {
      parts.push(`Estimated Amount: ${this.formatInr(est)}`);
    }
    window.open(this.site.whatsappUrl(parts.join('\n')), '_blank', 'noopener,noreferrer');
    this.closeBagModal();
  }

  openWebsiteModal(): void {
    this.websiteModalOpen.set(true);
  }

  closeWebsiteModal(): void {
    this.websiteModalOpen.set(false);
  }

  selectWebTier(key: 'static' | 'dynamic_single' | 'dynamic_pro'): void {
    this.calcTier.set(key);
    this.calcPages.set(key === 'static' ? 4 : 0);
  }

  formatInr(val: number): string {
    return '₹' + Math.round(val).toLocaleString('en-IN');
  }
}
