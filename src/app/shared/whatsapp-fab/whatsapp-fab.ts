import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SiteContentService } from '../../core/services/site-content.service';

@Component({
  selector: 'app-whatsapp-fab',
  imports: [FormsModule],
  template: `
    @if (open()) {
      <section class="chat-box" role="dialog" aria-modal="false" aria-label="Cratevia WhatsApp support chat">
        <header class="chat-head">
          <div class="chat-brand">
            <img [src]="site.activeMonogramUrl()" alt="" class="chat-mono" />
            <div>
              <strong>{{ site.settings().brand_name }} Support</strong>
              <span>Studio Support · Replies quickly</span>
            </div>
          </div>
          <button type="button" class="chat-close" (click)="open.set(false)" aria-label="Close chat">×</button>
        </header>

        <div class="chat-body">
          <div class="chat-bubble">
            Hi there! Choose what you need help with or type a quick message — we'll open it directly in WhatsApp so you can chat with our team.
          </div>

          <div class="topic-row">
            @for (topic of topics; track topic) {
              <button
                type="button"
                class="topic-chip"
                [class.active]="selectedTopic() === topic"
                (click)="selectTopic(topic)"
              >
                {{ topic }}
              </button>
            }
          </div>

          <div class="chat-fields">
            <input
              type="text"
              class="chat-input"
              [(ngModel)]="customerName"
              placeholder="Your name (optional)"
              aria-label="Your name"
            />
            <input
              type="text"
              class="chat-input"
              [(ngModel)]="referenceCode"
              placeholder="Order / Ref / Fancy Number (optional)"
              aria-label="Reference code or number"
            />
            <textarea
              class="chat-input chat-textarea"
              rows="3"
              [(ngModel)]="message"
              placeholder="Tell us how we can help..."
              aria-label="Support message"
            ></textarea>
          </div>
        </div>

        <footer class="chat-foot">
          <a
            [href]="formattedWhatsappUrl()"
            target="_blank"
            rel="noopener noreferrer"
            class="chat-send"
            (click)="open.set(false)"
          >
            Continue on WhatsApp ↗
          </a>
          <a [href]="'tel:' + cleanPhone()" class="chat-call">
            Or call {{ displayPhone() }}
          </a>
        </footer>
      </section>
    }

    <button
      type="button"
      class="wa-fab"
      (click)="open.set(!open())"
      [attr.aria-expanded]="open()"
      aria-label="Open Cratevia support chat"
    >
      @if (open()) {
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <span class="wa-label">Close</span>
      } @else {
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M20.5 11.7a8.6 8.6 0 0 1-12.7 7.6L3.5 20.5l1.2-4.1A8.6 8.6 0 1 1 20.5 11.7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M9.1 8.8c.2-.4.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.1.3 0 .5.4.7 1.2 1.6 2 2 .2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5 0 .6-.4 1.3-1 1.6-.6.3-1.5.3-2.9-.3-1.6-.7-3.1-2.1-3.9-3.6-.7-1.2-.8-2.2-.4-2.8.1-.2.2-.4.3-.7Z" fill="currentColor" />
        </svg>
        <span class="wa-label">Chat with us</span>
      }
    </button>
  `,
  styles: `
    .chat-box {
      position: fixed;
      left: 20px;
      bottom: 80px;
      z-index: 52;
      width: min(360px, calc(100vw - 28px));
      border-radius: 22px;
      border: 1px solid var(--border-strong);
      background: var(--bg-card);
      box-shadow: 0 22px 54px rgba(18, 14, 11, 0.24);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: chatPop 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes chatPop {
      from { opacity: 0; transform: translateY(14px) scale(0.96); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .chat-head {
      padding: 14px 16px;
      background: var(--text);
      color: var(--bg);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .chat-brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .chat-mono {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      object-fit: contain;
      background: #f4f0e9;
    }
    .chat-brand strong {
      display: block;
      font-size: 0.92rem;
    }
    .chat-brand span {
      display: block;
      font-size: 0.72rem;
      opacity: 0.78;
    }
    .chat-close {
      border: 0;
      background: transparent;
      color: inherit;
      font-size: 1.4rem;
      line-height: 1;
      cursor: pointer;
      padding: 4px;
      opacity: 0.8;
    }
    .chat-close:hover { opacity: 1; }
    .chat-body {
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: var(--bg);
    }
    .chat-bubble {
      padding: 11px 14px;
      border-radius: 4px 14px 14px 14px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      font-size: 0.84rem;
      line-height: 1.5;
      color: var(--text-secondary);
    }
    .topic-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .topic-chip {
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid var(--border-strong);
      background: var(--bg-card);
      color: var(--text-secondary);
      font-size: 0.73rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 180ms ease;
    }
    .topic-chip:hover { border-color: var(--accent); color: var(--accent); }
    .topic-chip.active {
      background: var(--accent);
      border-color: var(--accent);
      color: var(--accent-contrast);
    }
    .chat-fields {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .chat-input {
      width: 100%;
      padding: 9px 12px;
      border-radius: 10px;
      border: 1px solid var(--border-strong);
      background: var(--bg-card);
      color: var(--text);
      font-size: 0.86rem;
    }
    .chat-input:focus {
      outline: none;
      border-color: var(--accent);
    }
    .chat-textarea {
      resize: none;
    }
    .chat-foot {
      padding: 12px 16px 14px;
      background: var(--bg-card);
      border-top: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: center;
    }
    .chat-send {
      width: 100%;
      min-height: 44px;
      border-radius: 999px;
      background: var(--accent);
      color: var(--accent-contrast);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.82rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      transition: background-color 200ms ease, transform 200ms ease;
    }
    .chat-send:hover {
      background: var(--accent-hover);
      transform: translateY(-1px);
    }
    .chat-call {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--text-muted);
    }
    .chat-call:hover { color: var(--accent); }
    .wa-fab {
      position: fixed;
      left: 20px;
      bottom: 20px;
      z-index: 51;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 48px;
      padding: 0 20px 0 16px;
      border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--border-strong) 45%, transparent);
      background: var(--text);
      color: var(--bg);
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      cursor: pointer;
      box-shadow: 0 12px 28px rgba(20, 16, 12, 0.22);
      transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 220ms ease;
    }
    .wa-fab:hover {
      background: var(--accent);
      color: var(--accent-contrast);
      transform: translateY(-3px) scale(1.03);
    }
    @media (max-width: 520px) {
      .chat-box { left: 14px; bottom: 72px; }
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
  readonly site = inject(SiteContentService);
  readonly open = signal(false);
  readonly selectedTopic = signal('General Support');

  readonly topics = [
    'Paper / Cloth Bags',
    'Marketing Tags & Boxes',
    'Website & Automation',
    'Fancy Mobile Number',
    'Order Support',
  ];

  customerName = '';
  referenceCode = '';
  message = '';

  readonly displayPhone = computed(() => this.site.settings().contact_phone || '+91 9947002288');
  readonly cleanPhone = computed(() => this.displayPhone().replace(/[^\d+]/g, ''));

  selectTopic(topic: string): void {
    this.selectedTopic.set(topic);
    if (!this.message.trim()) {
      this.message = `Hi Cratevia! I need help with ${topic}.`;
    }
  }

  formattedWhatsappUrl(): string {
    const lines = [`Hi Cratevia Support!`, `Topic: ${this.selectedTopic()}`];
    if (this.customerName.trim()) lines.push(`Name: ${this.customerName.trim()}`);
    if (this.referenceCode.trim()) lines.push(`Ref / Number: ${this.referenceCode.trim()}`);
    if (this.message.trim()) lines.push(`Message: ${this.message.trim()}`);
    return this.site.whatsappUrl(lines.join('\n'));
  }
}
