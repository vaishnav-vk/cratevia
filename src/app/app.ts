import { Component, OnInit, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SiteContentService } from './core/services/site-content.service';
import { ThemeService } from './core/services/theme.service';
import { Footer } from './shared/footer/footer';
import { Navbar } from './shared/navbar/navbar';
import { ScrollProgress } from './shared/scroll-progress/scroll-progress';
import { ToastContainer } from './shared/toast/toast';
import { WhatsappFab } from './shared/whatsapp-fab/whatsapp-fab';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, Footer, ScrollProgress, WhatsappFab, ToastContainer],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly site = inject(SiteContentService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  readonly isAdminRoute = signal(false);

  private isStudioPath(url: string): boolean {
    const clean = url.split('?')[0].split('#')[0];
    return clean.startsWith('/admin') || clean.startsWith('/login');
  }

  ngOnInit(): void {
    this.theme.mode();
    void this.site.loadSite();
    void this.site.loadLiveNumbers();

    this.isAdminRoute.set(this.isStudioPath(this.router.url));
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(event => {
        this.isAdminRoute.set(this.isStudioPath(event.urlAfterRedirects));
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0 });
        }
      });
  }
}
