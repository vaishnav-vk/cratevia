import { Service, signal } from '@angular/core';

export interface ToastMessage {
  id: number;
  text: string;
  kind: 'success' | 'error' | 'info';
}

@Service()
export class ToastService {
  private nextId = 1;
  readonly messages = signal<ToastMessage[]>([]);

  show(text: string, kind: 'success' | 'error' | 'info' = 'success'): void {
    const id = this.nextId++;
    this.messages.update(list => [...list, { id, text, kind }]);
    setTimeout(() => this.dismiss(id), 4000);
  }

  dismiss(id: number): void {
    this.messages.update(list => list.filter(item => item.id !== id));
  }
}
