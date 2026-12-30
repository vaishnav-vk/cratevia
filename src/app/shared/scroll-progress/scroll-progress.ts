import { Component, OnDestroy, OnInit, signal } from '@angular/core';

@Component({
  selector: 'app-scroll-progress',
  template: `
    <div class="scroll-track" aria-hidden="true">
      <div class="scroll-fill" [style.transform]="'scaleX(' + progress() + ')'"></div>
    </div>
  `,
  styles: `
    .scroll-track {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 2px;
      z-index: 60;
      background: transparent;
      pointer-events: none;
    }
    .scroll-fill {
      height: 100%;
      width: 100%;
      transform-origin: left center;
      background: linear-gradient(90deg, var(--accent), var(--accent-hover));
      transition: transform 80ms linear;
    }
  `,
})
export class ScrollProgress implements OnInit, OnDestroy {
  readonly progress = signal(0);
  private ticking = false;

  private readonly onScroll = () => {
    if (this.ticking) return;
    this.ticking = true;
    requestAnimationFrame(() => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      this.progress.set(pct);
      this.ticking = false;
    });
  };

  ngOnInit(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', this.onScroll, { passive: true });
      this.onScroll();
    }
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', this.onScroll);
    }
  }
}
