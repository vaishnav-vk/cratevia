import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteContentService } from '../../core/services/site-content.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';

@Component({
  selector: 'app-services',
  imports: [RouterLink, ScrollRevealDirective],
  templateUrl: './services.html',
  styleUrl: './services.css',
})
export class Services {
  readonly site = inject(SiteContentService);
  readonly selectedCategory = signal('All');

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

  serviceQueryParams(title: string): { service: string } {
    return { service: title };
  }
}
