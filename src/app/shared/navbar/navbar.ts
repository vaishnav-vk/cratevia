import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SiteContentService } from '../../core/services/site-content.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar implements OnInit, OnDestroy {
  readonly site = inject(SiteContentService);
  readonly theme = inject(ThemeService);
  readonly menuOpen = signal(false);
  readonly scrolled = signal(false);
  readonly lastClicked = signal('');
  readonly themeSpin = signal(false);

  private readonly onScroll = () => {
    this.scrolled.set(window.scrollY > 28);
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

  triggerClickPop(key: string): void {
    this.lastClicked.set(key);
    setTimeout(() => {
      if (this.lastClicked() === key) this.lastClicked.set('');
    }, 360);
  }

  toggleTheme(): void {
    this.themeSpin.set(true);
    this.theme.toggle();
    setTimeout(() => this.themeSpin.set(false), 480);
  }

  toggleMenu(): void {
    this.menuOpen.update(v => !v);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
