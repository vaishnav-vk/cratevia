import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteContentService } from '../../core/services/site-content.service';
import { ScrollRevealDirective } from '../../shared/directives/scroll-reveal.directive';
import { SpotlightCardDirective } from '../../shared/directives/spotlight-card.directive';

interface StoryFrame {
  chapter: string;
  caption: string;
  image: string;
  alt: string;
}

@Component({
  selector: 'app-fancy-numbers-story',
  imports: [RouterLink, ScrollRevealDirective, SpotlightCardDirective],
  templateUrl: './fancy-numbers-story.html',
  styleUrl: './fancy-numbers-story.css',
})
export class FancyNumbersStoryPage implements OnInit, OnDestroy {
  readonly site = inject(SiteContentService);
  readonly activeFrame = signal(0);
  private reelTimer: ReturnType<typeof setInterval> | null = null;

  readonly storyFrames: StoryFrame[] = [
    {
      chapter: 'Chapter 01 · The First Call',
      caption: 'Every dream in Kozhikode begins with a ringing phone — a family blessing, a first customer, a new beginning.',
      image: 'assets/illustrations/story-kozhikode.png',
      alt: 'Two founders in a sunny Kozhikode creative studio',
    },
    {
      chapter: 'Chapter 02 · Carried With Pride',
      caption: 'When your number lives on your paper bags, cloth totes, and gift boxes, people carry your name home.',
      image: 'assets/illustrations/story-packaging.png',
      alt: 'Kraft paper bags, cotton cloth tote and gift box illustration',
    },
    {
      chapter: 'Chapter 03 · Remembered Forever',
      caption: 'On your website, NFC card, and every callback — a thoughtful number turns strangers into regulars.',
      image: 'assets/illustrations/story-digital.png',
      alt: 'Website laptop, glowing phone and NFC card illustration',
    },
  ];

  ngOnInit(): void {
    void this.site.loadLiveNumbers();
    if (typeof window !== 'undefined') {
      this.reelTimer = setInterval(() => {
        this.activeFrame.update(curr => (curr + 1) % this.storyFrames.length);
      }, 4800);
    }
  }

  ngOnDestroy(): void {
    if (this.reelTimer) clearInterval(this.reelTimer);
  }

  selectFrame(index: number): void {
    this.activeFrame.set(index);
    if (this.reelTimer) {
      clearInterval(this.reelTimer);
      this.reelTimer = setInterval(() => {
        this.activeFrame.update(curr => (curr + 1) % this.storyFrames.length);
      }, 4800);
    }
  }

  reserveUrl(num: string, price: string): string {
    return this.site.whatsappUrl(
      `Hi Cratevia! I would like to reserve this fancy number: ${num} (${price}).`
    );
  }
}
