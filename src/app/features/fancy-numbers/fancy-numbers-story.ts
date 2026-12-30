import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteContentService } from '../../core/services/site-content.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';
import { SpotlightCardDirective } from '../../shared/directives/spotlight-card.directive';

@Component({
  selector: 'app-fancy-numbers-story',
  imports: [RouterLink, ScrollRevealDirective, SpotlightCardDirective],
  templateUrl: './fancy-numbers-story.html',
  styleUrl: './fancy-numbers-story.css',
})
export class FancyNumbersStoryPage implements OnInit {
  readonly site = inject(SiteContentService);

  ngOnInit(): void {
    void this.site.loadLiveNumbers();
  }

  reserveUrl(num: string, price: string): string {
    return this.site.whatsappUrl(
      `Hi Cratevia! I would like to reserve this fancy number: ${num} (${price}).`
    );
  }
}
