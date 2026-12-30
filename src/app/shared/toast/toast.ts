import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  template: `
    <div class="toast-stack" role="status" aria-live="polite">
      @for (item of toast.messages(); track item.id) {
        <div
          class="toast-item"
          [class.toast-error]="item.kind === 'error'"
          [class.toast-info]="item.kind === 'info'"
        >
          <span>{{ item.text }}</span>
          <button type="button" (click)="toast.dismiss(item.id)" aria-label="Dismiss notification">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-stack {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 120;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 360px;
    }
    .toast-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 12px;
      background: var(--text);
      color: var(--bg);
      font-size: 0.88rem;
      font-weight: 500;
      box-shadow: var(--shadow-lg);
    }
    .toast-error {
      background: #8c261e;
      color: #fff;
    }
    .toast-info {
      background: var(--accent);
      color: var(--accent-contrast);
    }
    button {
      background: transparent;
      border: 0;
      color: inherit;
      font-size: 1.2rem;
      line-height: 1;
      cursor: pointer;
      opacity: 0.8;
    }
    button:hover {
      opacity: 1;
    }
  `,
})
export class ToastContainer {
  readonly toast = inject(ToastService);
}
