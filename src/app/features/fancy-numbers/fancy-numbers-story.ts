import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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

interface TelecomOperator {
  key: 'jio' | 'airtel' | 'vi' | 'bsnl';
  name: string;
  tagline: string;
}

interface PatternSample {
  key: string;
  label: string;
  sample: string;
  rarity: string;
  note: string;
}

const ROOT_MEANINGS: Record<number, string> = {
  1: 'Leadership & originality — strong for founders and new ventures.',
  2: 'Harmony & partnership — warm, calm, memorable for personal lines.',
  3: 'Creativity & expression — loved by studios, cafes & creators.',
  4: 'Structure & stability — dependable for logistics & real estate.',
  5: 'Momentum & trade — popular for fast-moving sales & retail.',
  6: 'Luxury & hospitality — ideal for boutiques, salons & jewellery.',
  7: 'Trust & intuition — understated elegance for consultants & doctors.',
  8: 'Power & scale — bold presence for showrooms & enterprises.',
  9: 'Authority & mastery — iconic all-rounder for flagship brands.',
};

@Component({
  selector: 'app-fancy-numbers-story',
  imports: [RouterLink, FormsModule, ScrollRevealDirective, SpotlightCardDirective],
  templateUrl: './fancy-numbers-story.html',
  styleUrl: './fancy-numbers-story.css',
})
export class FancyNumbersStoryPage implements OnInit, OnDestroy {
  readonly site = inject(SiteContentService);
  readonly activeFrame = signal(0);
  readonly activeOperator = signal<'jio' | 'airtel' | 'vi' | 'bsnl'>('jio');
  readonly activePatternKey = signal('mirror');
  readonly checkerInput = signal('9895077777');
  private reelTimer: ReturnType<typeof setInterval> | null = null;

  readonly operators: TelecomOperator[] = [
    { key: 'jio', name: 'Jio', tagline: '5G ready · Fast MNP activation & eSIM support across India.' },
    { key: 'airtel', name: 'Airtel', tagline: 'Works smoothly on Airtel Prepaid, Postpaid & eSIM via UPC porting.' },
    { key: 'vi', name: 'Vi', tagline: 'Seamless activation on Vi circles with doorstep KYC options.' },
    { key: 'bsnl', name: 'BSNL', tagline: 'Pan-India coverage — easy porting into BSNL prepaid or postpaid.' },
  ];

  readonly patternSamples: PatternSample[] = [
    { key: 'mirror', label: 'Mirror', sample: '98950 05989', rarity: 'Signature', note: 'Reads symmetrically — effortless recall on bags and signboards.' },
    { key: 'semi', label: 'Semi-Mirror', sample: '9895 123 123', rarity: 'Rare', note: 'Repeating 3-digit rhythm people remember after hearing it once.' },
    { key: 'quad', label: 'Quad / Penta', sample: '98950 77777', rarity: 'Collector', note: 'Four or five identical digits together — instant showroom prestige.' },
    { key: 'triple', label: 'Triple End', sample: '99470 02888', rarity: 'Popular', note: 'Clean triple finish that commands attention on business cards.' },
    { key: 'zero', label: 'Ends 000', sample: '98460 11000', rarity: 'Business VIP', note: 'Crisp zero endings designed for hotlines and delivery orders.' },
    { key: 'seq', label: 'Sequence', sample: '9895 123456', rarity: 'Ultra Rare', note: 'Smooth rising run — unmistakably clean on WhatsApp and websites.' },
    { key: '786', label: '786 Lucky', sample: '98950 00786', rarity: 'Auspicious', note: 'Iconic lucky finish sought after for family & flagship numbers.' },
  ];

  readonly sampleChips = ['9947002288', '9895077777', '9846006489', '9895123456'];

  readonly storyFrames: StoryFrame[] = [
    {
      chapter: 'Chapter 01 · The First Call',
      caption: 'Every dream begins with a ringing phone — a family blessing, a first customer, a new beginning.',
      image: 'assets/illustrations/story-kozhikode.png',
      alt: 'Two founders in a sunny creative studio',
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

  readonly currentOperator = computed(
    () => this.operators.find(o => o.key === this.activeOperator()) ?? this.operators[0]
  );

  readonly currentPattern = computed(
    () => this.patternSamples.find(p => p.key === this.activePatternKey()) ?? this.patternSamples[0]
  );

  readonly analysis = computed(() => {
    const digits = (this.checkerInput() || '').replace(/\D/g, '').slice(0, 10);
    if (!digits) return null;
    const nums = digits.split('').map(Number);
    const totalSum = nums.reduce((a, b) => a + b, 0);
    let root = totalSum;
    while (root > 9) {
      root = String(root)
        .split('')
        .reduce((a, b) => a + Number(b), 0);
    }

    const tags: string[] = [];
    if (/(.)\1{3,}/.test(digits)) tags.push('Quad+');
    else if (/(.)\1{2}/.test(digits)) tags.push('Triple');
    if (digits.endsWith('000')) tags.push('Ends 000');
    else if (digits.endsWith('00')) tags.push('Ends 00');
    if (digits.length >= 6) {
      const tail = digits.slice(-6);
      if (tail === tail.split('').reverse().join('')) tags.push('Mirror');
      if (tail.slice(0, 3) === tail.slice(3)) tags.push('Semi-Mirror');
    }
    if (/0123|1234|2345|3456|4567|5678|6789/.test(digits)) tags.push('Sequence');
    if (digits.includes('786')) tags.push('786 Lucky');
    if (!digits.includes('4') && !digits.includes('8')) tags.push('No 4 / No 8');
    if (tags.length === 0) tags.push('Classic Clean');

    const formatted =
      digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;

    return {
      digits,
      formatted,
      totalSum,
      root,
      tags,
      meaning: ROOT_MEANINGS[root] ?? 'Balanced everyday presence.',
    };
  });

  ngOnInit(): void {
    void this.site.loadLiveNumbers();
    if (typeof window !== 'undefined') {
      this.reelTimer = setInterval(() => {
        this.activeFrame.update(curr => (curr + 1) % this.storyFrames.length);
      }, 5200);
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
      }, 5200);
    }
  }

  reserveUrl(num: string, price: string): string {
    return this.site.whatsappUrl(
      `Hi Cratevia! I would like to reserve this fancy number: ${num} (${price}).`
    );
  }
}
