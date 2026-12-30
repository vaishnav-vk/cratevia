import { AfterViewInit, Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';

export type RevealVariant = 'up' | 'fade' | 'left' | 'right' | 'scale';

@Directive({
  selector: '[appScrollReveal]',
})
export class ScrollRevealDirective implements AfterViewInit, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  readonly appScrollReveal = input<RevealVariant | ''>('up');
  readonly revealDelay = input<number>(0);

  private observer: IntersectionObserver | null = null;

  ngAfterViewInit(): void {
    const node = this.el.nativeElement;
    const variant = this.appScrollReveal() || 'up';
    node.classList.add('reveal-init', `reveal-${variant}`);
    const delay = this.revealDelay();
    if (delay > 0) {
      node.style.transitionDelay = `${delay}ms`;
    }

    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    ) {
      node.classList.add('is-revealed');
      return;
    }

    this.observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            this.observer?.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );
    this.observer.observe(node);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
