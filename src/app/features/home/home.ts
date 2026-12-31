import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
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
export class Home implements OnInit, OnDestroy {
  readonly site = inject(SiteContentService);
  readonly activeStorySlide = signal(0);
  private slideTimer: ReturnType<typeof setInterval> | null = null;

  readonly storyFrames = [
    {
      chapter: 'Our Studio',
      caption: 'Born out of warmth, craft, and the pride of helping growing brands feel unforgettable.',
      image: 'assets/illustrations/story-kozhikode.png',
      alt: 'Two Cratevia designers in studio',
    },
    {
      chapter: 'Tangible Craft',
      caption: 'Paper bags, cloth bags, boxes, and marketing tags that make every hand-off feel special.',
      image: 'assets/illustrations/story-packaging.png',
      alt: 'Kraft paper bags, cloth totes and boxes illustration',
    },
    {
      chapter: 'Digital & Numbers',
      caption: 'Websites, automation, and signature mobile numbers that stay close to your customers.',
      image: 'assets/illustrations/story-digital.png',
      alt: 'Laptop, automation and NFC mobile illustration',
    },
  ];

  ngOnInit(): void {
    if (typeof window !== 'undefined') {
      this.slideTimer = setInterval(() => {
        this.activeStorySlide.update(i => (i + 1) % this.storyFrames.length);
      }, 4800);
    }
  }

  ngOnDestroy(): void {
    if (this.slideTimer) clearInterval(this.slideTimer);
  }

  selectStorySlide(index: number): void {
    this.activeStorySlide.set(index);
    if (this.slideTimer) {
      clearInterval(this.slideTimer);
      this.slideTimer = setInterval(() => {
        this.activeStorySlide.update(i => (i + 1) % this.storyFrames.length);
      }, 4800);
    }
  }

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

  serviceQuoteParam(title: string, slug = ''): string | null {
    const text = `${title} ${slug}`.toLowerCase();
    if (text.includes('paper bag') || text.includes('paper-bag')) return 'paper-bags';
    if (text.includes('cloth bag') || text.includes('cloth-bag')) return 'cloth-bags';
    if (text.includes('courier bag') || text.includes('courier-bag')) return 'courier-bags';
    if (text.includes('website')) return 'website';
    return null;
  }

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
