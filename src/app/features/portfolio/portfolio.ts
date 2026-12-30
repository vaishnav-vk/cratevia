import { Component, computed, inject, signal } from '@angular/core';
import { SiteContentService } from '../../core/services/site-content.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';

@Component({
  selector: 'app-portfolio',
  imports: [ScrollRevealDirective],
  templateUrl: './portfolio.html',
  styleUrl: './portfolio.css',
})
export class Portfolio {
  readonly site = inject(SiteContentService);
  readonly selectedCategory = signal('All');

  readonly categories = computed(() => {
    const cats = new Set<string>(['All']);
    for (const item of this.site.portfolio()) {
      if (item.category) cats.add(item.category);
    }
    return Array.from(cats);
  });

  readonly filteredProjects = computed(() => {
    const cat = this.selectedCategory();
    if (cat === 'All') return this.site.portfolio();
    return this.site.portfolio().filter(p => p.category === cat);
  });

  selectCategory(cat: string): void {
    this.selectedCategory.set(cat);
  }
}
