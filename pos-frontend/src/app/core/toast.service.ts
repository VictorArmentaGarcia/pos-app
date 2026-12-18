import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  tipo: 'ok' | 'error' | 'aviso';
  texto: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private seq = 0;
  readonly toasts = signal<Toast[]>([]);

  ok(texto: string) {
    this.mostrar('ok', texto);
  }
  error(texto: string) {
    this.mostrar('error', texto, 6000);
  }
  aviso(texto: string) {
    this.mostrar('aviso', texto, 8000);
  }

  cerrar(id: number) {
    this.toasts.update((l) => l.filter((t) => t.id !== id));
  }

  private mostrar(tipo: Toast['tipo'], texto: string, ms = 3500) {
    const id = ++this.seq;
    this.toasts.update((l) => [...l, { id, tipo, texto }]);
    setTimeout(() => this.cerrar(id), ms);
  }
}
