import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SiteContentService } from '../../core/services/site-content.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';

@Component({
  selector: 'app-services',
  imports: [RouterLink, FormsModule, ScrollRevealDirective],
  templateUrl: './services.html',
  styleUrl: './services.css',
})
export class Services {
  readonly site = inject(SiteContentService);
  readonly selectedCategory = signal('All');

  readonly webPackages = [
    {
      key: 'static' as const,
      badge: 'Free Hosting',
      title: 'Static Website',
      price: 4999,
      suffix: '',
      subtitle: 'Perfect for portfolios, landing pages & small businesses.',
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
      title: 'Dynamic Website',
      price: 7999,
      suffix: '+',
      subtitle: 'Includes a single admin dashboard to edit content easily.',
      features: [
        'Single admin dashboard included',
        'Hosting extra based on usage (domain excluded)',
        'Static add-on pages: ₹250 / page',
        'Dynamic pages priced by scope',
      ],
    },
    {
      key: 'dynamic_pro' as const,
      badge: 'Custom APIs',
      title: 'Advanced Dynamic',
      price: 9999,
      suffix: '+',
      subtitle: 'Built for heavy backend calls, APIs, calculators & workflows.',
      features: [
        'Multiple backend / API integrations',
        'Hosting extra based on usage (domain excluded)',
        'Static add-on pages: ₹250 / page',
        'Custom modules & dashboards',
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
    const hostingNote = pkg.key === 'static' ? 'Free hosting, domain excluded' : 'Hosting extra by usage, domain excluded';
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

  selectWebTier(key: 'static' | 'dynamic_single' | 'dynamic_pro'): void {
    this.calcTier.set(key);
    this.calcPages.set(key === 'static' ? 4 : 0);
  }

  formatInr(val: number): string {
    return '₹' + Math.round(val).toLocaleString('en-IN');
  }

  serviceQueryParams(title: string): { service: string } {
    return { service: title };
  }
}
