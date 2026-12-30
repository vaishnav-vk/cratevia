import { Directive, ElementRef, inject } from '@angular/core';

@Directive({
  selector: '[appSpotlightCard]',
  host: {
    '(pointermove)': 'onPointerMove($event)',
    '(pointerleave)': 'onPointerLeave()',
    class: 'spotlight-surface',
  },
})
export class SpotlightCardDirective {
  private readonly el = inject(ElementRef<HTMLElement>);

  onPointerMove(event: PointerEvent): void {
    const node = this.el.nativeElement;
    const rect = node.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    node.style.setProperty('--mx', `${x}px`);
    node.style.setProperty('--my', `${y}px`);
    node.style.setProperty('--spot-opacity', '1');
  }

  onPointerLeave(): void {
    this.el.nativeElement.style.setProperty('--spot-opacity', '0');
  }
}
