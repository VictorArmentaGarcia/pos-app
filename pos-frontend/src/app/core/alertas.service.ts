import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { Producto } from './models';
import { ToastService } from './toast.service';

/**
 * Consulta periódicamente los productos por agotarse (stock <= stock mínimo)
 * y avisa cuando aparece alguno nuevo. Al estar el almacén en la nube, todas
 * las cajas/celulares ven la misma alerta.
 */
@Injectable({ providedIn: 'root' })
export class AlertasService {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  readonly productos = signal<Producto[]>([]);
  readonly total = signal(0);

  private conocidos = new Set<number>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private primeraCarga = true;

  iniciar(intervaloMs = 30 * 60_000): void {
    this.detener();
    this.primeraCarga = true;
    this.conocidos.clear();
    this.refrescar();
    this.timer = setInterval(() => this.refrescar(), intervaloMs);
  }

  detener(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  refrescar(): void {
    if (!this.auth.autenticado()) return;
    this.api.alertasStock().subscribe({
      next: (r) => {
        const nuevos = r.productos.filter((p) => !this.conocidos.has(p.id));
        this.productos.set(r.productos);
        this.total.set(r.total);
        this.conocidos = new Set(r.productos.map((p) => p.id));
        if (this.primeraCarga && r.total > 0) {
          this.toast.aviso(`⚠️ Hay ${r.total} producto(s) por agotarse.`);
        } else if (!this.primeraCarga && nuevos.length > 0) {
          const nombres = nuevos.slice(0, 3).map((p) => p.nombre).join(', ');
          this.toast.aviso(`⚠️ Se está agotando: ${nombres}${nuevos.length > 3 ? '…' : ''}`);
        }
        this.primeraCarga = false;
      },
      error: () => {
        /* silencioso: se reintenta en el siguiente ciclo */
      },
    });
  }
}
