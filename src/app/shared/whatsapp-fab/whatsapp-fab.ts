import { Component, computed, inject } from '@angular/core';
import { SiteContentService } from '../../core/services/site-content.service';

@Component({
  selector: 'app-whatsapp-fab',
  template: `
    <a
      [href]="whatsappUrl()"
      target="_blank"
      rel="noopener noreferrer"
      class="wa-fab"
      aria-label="Chat on WhatsApp +91 9947002288"
      title="Chat on WhatsApp"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20.5 11.7a8.6 8.6 0 0 1-12.7 7.6L3.5 20.5l1.2-4.1A8.6 8.6 0 1 1 20.5 11.7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M9.1 8.8c.2-.4.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.1.3 0 .5.4.7 1.2 1.6 2 2 .2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5 0 .6-.4 1.3-1 1.6-.6.3-1.5.3-2.9-.3-1.6-.7-3.1-2.1-3.9-3.6-.7-1.2-.8-2.2-.4-2.8.1-.2.2-.4.3-.7Z" fill="currentColor" />
      </svg>
      <span class="wa-label">Chat with us</span>
    </a>
  `,
  styles: `
    .wa-fab {
      position: fixed;
      left: 20px;
      bottom: 20px;
      z-index: 50;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 48px;
      padding: 0 20px 0 16px;
      border-radius: 999px;
      background: var(--text);
      color: var(--bg);
      border: 1px solid color-mix(in srgb, var(--border-strong) 45%, transparent);
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      box-shadow: 0 12px 28px rgba(20, 16, 12, 0.22);
      transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 220ms ease;
    }
    .wa-fab:hover {
      background: var(--accent);
      color: var(--accent-contrast);
      transform: translateY(-3px) scale(1.03);
    }
    @media (max-width: 520px) {
      .wa-fab {
        left: 14px;
        bottom: 14px;
        width: 48px;
        padding: 0;
        justify-content: center;
      }
      .wa-label { display: none; }
    }
  `,
})
export class WhatsappFab {
  private readonly site = inject(SiteContentService);

  readonly whatsappUrl = computed(() => {
    const raw = (this.site.settings().contact_whatsapp || this.site.settings().contact_phone || '919947002288').replace(/\D/g, '');
    const phone = raw.length === 10 ? `91${raw}` : raw || '919947002288';
    const text = encodeURIComponent('Hi Cratevia! I would like to chat about a project.');
    return `https://wa.me/${phone}?text=${text}`;
  });
}
