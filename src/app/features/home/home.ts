import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteContentService } from '../../core/services/site-content.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';
import { SpotlightCardDirective } from '../../shared/directives/spotlight-card.directive';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ScrollRevealDirective, SpotlightCardDirective],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  readonly site = inject(SiteContentService);

  readonly marqueeItems = [
    'Paper Bags',
    'Cloth Bags',
    'Custom Boxes',
    'Courier Mailers',
    'Marketing Tags',
    'NFC Cards',
    'Website Works',
    'Automation',
    'Fancy Mobile Numbers',
  ];

  serviceQuoteUrl(title: string): string {
    return this.site.whatsappUrl(`Hi Cratevia! I would like to get a quote for: ${title}.`);
  }

  liveNumberQuoteUrl(num: string, priceLabel: string): string {
    return this.site.whatsappUrl(
      `Hi Cratevia! I would like to reserve this fancy number: ${num} (${priceLabel}).`
    );
  }

  isAnchorLink(link: string): boolean {
    return link.startsWith('#');
  }

  isExternalLink(link: string): boolean {
    return link.startsWith('http://') || link.startsWith('https://');
  }

  padIndex(index: number): string {
    return String(index + 1).padStart(2, '0');
  }
}
