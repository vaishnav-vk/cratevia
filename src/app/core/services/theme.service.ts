import { Service, signal } from '@angular/core';
import { SiteSettings } from '../models/site.models';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'cratevia-theme-mode';
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

@Service()
export class ThemeService {
  readonly mode = signal<ThemeMode>(this.readInitialMode());

  constructor() {
    this.applyMode(this.mode());
  }

  toggle(): void {
    const next: ThemeMode = this.mode() === 'light' ? 'dark' : 'light';
    this.mode.set(next);
    this.applyMode(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage restrictions
    }
  }

  applyBrandColors(settings: Partial<SiteSettings>): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement.style;
    if (settings.accent_color && HEX_COLOR_RE.test(settings.accent_color)) {
      root.setProperty('--brand-accent', settings.accent_color);
    }
    if (settings.accent_hover_color && HEX_COLOR_RE.test(settings.accent_hover_color)) {
      root.setProperty('--brand-accent-hover', settings.accent_hover_color);
    }
    if (settings.light_bg_color && HEX_COLOR_RE.test(settings.light_bg_color)) {
      root.setProperty('--brand-light-bg', settings.light_bg_color);
    }
    if (settings.dark_bg_color && HEX_COLOR_RE.test(settings.dark_bg_color)) {
      root.setProperty('--brand-dark-bg', settings.dark_bg_color);
    }
  }

  private readInitialMode(): ThemeMode {
    if (typeof window === 'undefined') return 'light';
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage restrictions
    }
    // Default to light background as requested
    return 'light';
  }

  private applyMode(mode: ThemeMode): void {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', mode);
  }
}
