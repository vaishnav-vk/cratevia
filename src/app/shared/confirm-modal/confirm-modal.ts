import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-modal',
  template: `
    @if (open()) {
      <div class="modal-backdrop" (click)="cancelled.emit()">
        <div
          class="modal-card"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="title()"
          (click)="$event.stopPropagation()"
        >
          <h3 class="display-heading">{{ title() }}</h3>
          <p>{{ message() }}</p>
          <div class="modal-actions">
            <button type="button" class="btn-outline-brand" (click)="cancelled.emit()">
              {{ cancelLabel() }}
            </button>
            <button type="button" class="btn-danger-solid" (click)="confirmed.emit()">
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 100;
      background: rgba(16, 11, 8, 0.56);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .modal-card {
      width: 100%;
      max-width: 420px;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 28px;
      box-shadow: var(--shadow-lg);
    }
    h3 {
      font-size: 1.4rem;
      margin-bottom: 10px;
    }
    p {
      color: var(--text-secondary);
      font-size: 0.94rem;
      margin-bottom: 24px;
    }
    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn-danger-solid {
      padding: 11px 20px;
      border-radius: var(--radius-pill);
      border: 1px solid #9f2d23;
      background: #9f2d23;
      color: #fff;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-danger-solid:hover {
      background: #84231a;
    }
  `,
})
export class ConfirmModal {
  readonly open = input.required<boolean>();
  readonly title = input<string>('Please confirm');
  readonly message = input<string>('Are you sure you want to continue?');
  readonly confirmLabel = input<string>('Delete');
  readonly cancelLabel = input<string>('Cancel');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
