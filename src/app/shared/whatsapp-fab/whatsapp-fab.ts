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
      <span class="wa-ring" aria-hidden="true"></span>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20.5 11.7a8.6 8.6 0 0 1-12.7 7.6L3.5 20.5l1.2-4.1A8.6 8.6 0 1 1 20.5 11.7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M9.1 8.8c.2-.4.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.1.3 0 .5.4.7 1.2 1.6 2 2 .2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5 0 .6-.4 1.3-1 1.6-.6.3-1.5.3-2.9-.3-1.6-.7-3.1-2.1-3.9-3.6-.7-1.2-.8-2.2-.4-2.8.1-.2.2-.4.3-.7Z" fill="currentColor" />
      </svg>
      <span class="wa-label">Chat</span>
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
      height: 50px;
      padding: 0 18px 0 14px;
      border-radius: 999px;
      background: #1f6b45;
      color: #fff;
      font-size: 0.84rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      box-shadow: 0 12px 30px rgba(20, 45, 32, 0.34);
      transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease;
    }
    .wa-fab:hover {
      background: #175435;
      transform: translateY(-3px) scale(1.03);
    }
    .wa-ring {
      position: absolute;
      inset: -4px;
      border-radius: 999px;
      border: 1.5px solid rgba(31, 107, 69, 0.45);
      animation: waPulse 2.8s ease-out infinite;
      pointer-events: none;
    }
    @keyframes waPulse {
      0% { opacity: 0.7; transform: scale(1); }
      100% { opacity: 0; transform: scale(1.22); }
    }
    @media (max-width: 520px) {
      .wa-fab {
        left: 14px;
        bottom: 14px;
        width: 50px;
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
    const text = encodeURIComponent('Hi Cratevia! I would like to enquire about your services.');
    return `https://wa.me/${phone}?text=${text}`;
  });
}
