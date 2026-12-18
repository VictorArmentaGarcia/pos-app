import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { EstadoVenta, Usuario, Venta } from '../core/models';
import { ToastService } from '../core/toast.service';
import { ETIQUETA_METODO, descargarCsv, dinero, fechaHora, hoyISO, mensajeError } from '../core/util';
import { TicketModalComponent } from '../shared/ticket-modal.component';
import { AlertasService } from '../core/alertas.service';

@Component({
  selector: 'app-ventas-historial',
  imports: [FormsModule, TicketModalComponent],
  template: `
    <div class="pagina-encabezado">
      <h2>Historial de ventas</h2>
      <span class="espaciador"></span>
      <button class="btn" (click)="exportar()" [disabled]="ventas().length === 0">⬇️ Exportar CSV</button>
    </div>

    <div class="card filtros">
      <label class="campo"><span>Desde</span><input class="input" type="date" [(ngModel)]="desde" /></label>
      <label class="campo"><span>Hasta</span><input class="input" type="date" [(ngModel)]="hasta" /></label>
      <label class="campo"><span>Folio</span><input class="input" [(ngModel)]="folio" placeholder="V-000…" (keydown.enter)="buscar(0)" /></label>
      @if (auth.esAdmin()) {
        <label class="campo">
          <span>Vendedor</span>
          <select class="input" [(ngModel)]="vendedorId">
            <option [ngValue]="null">Todos</option>
            @for (u of vendedores(); track u.id) {
              <option [ngValue]="u.id">{{ u.nombreCompleto }}</option>
            }
          </select>
        </label>
      }
      <label class="campo">
        <span>Estado</span>
        <select class="input" [(ngModel)]="estado">
          <option value="">Todos</option>
          <option value="COMPLETADA">Completadas</option>
          <option value="CANCELADA">Canceladas</option>
        </select>
      </label>
      <button class="btn btn-primario" (click)="buscar(0)">Buscar</button>
    </div>

    <div class="card">
      <div class="tabla-scroll">
        <table class="tabla">
          <thead>
            <tr>
              <th>Folio</th>
              <th>Fecha</th>
              <th>Vendedor</th>
              <th>Pago</th>
              <th class="der">Total</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (v of ventas(); track v.id) {
              <tr>
                <td><strong>{{ v.folio }}</strong></td>
                <td>{{ fecha(v.fecha) }}</td>
                <td>{{ v.vendedorNombre }}</td>
                <td>{{ metodo[v.metodoPago] }}</td>
                <td class="der">{{ mx(v.total) }}</td>
                <td>
                  <span class="badge" [class.badge-verde]="v.estado === 'COMPLETADA'" [class.badge-rojo]="v.estado === 'CANCELADA'">
                    {{ v.estado === 'COMPLETADA' ? 'Completada' : 'Cancelada' }}
                  </span>
                </td>
                <td class="acciones">
                  <button class="btn btn-sm" (click)="verTicket(v.id)">🧾 Ticket</button>
                  @if (auth.esAdmin() && v.estado === 'COMPLETADA') {
                    <button class="btn btn-sm btn-peligro" (click)="abrirCancelar(v)">Cancelar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="vacio">Sin ventas en el periodo.</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (totalPaginas() > 1) {
        <div class="paginacion">
          <button class="btn btn-sm" [disabled]="pagina() === 0" (click)="buscar(pagina() - 1)">‹ Anterior</button>
          <span>Página {{ pagina() + 1 }} de {{ totalPaginas() }}</span>
          <button class="btn btn-sm" [disabled]="pagina() + 1 >= totalPaginas()" (click)="buscar(pagina() + 1)">Siguiente ›</button>
        </div>
      }
    </div>

    @if (ticket(); as t) {
      <app-ticket-modal [venta]="t" (cerrar)="ticket.set(null)" />
    }

    @if (aCancelar(); as v) {
      <div class="modal-fondo" (click)="aCancelar.set(null)">
        <div class="modal modal-sm" (click)="$event.stopPropagation()">
          <div class="modal-titulo">
            <h3>Cancelar venta {{ v.folio }}</h3>
            <button class="btn-icono" (click)="aCancelar.set(null)">✕</button>
          </div>
          <p>Total: <strong>{{ mx(v.total) }}</strong>. Los productos regresarán al almacén.</p>
          <label class="campo">
            <span>Motivo</span>
            <textarea class="input" rows="3" [(ngModel)]="motivo"></textarea>
          </label>
          <div class="modal-acciones">
            <button class="btn" (click)="aCancelar.set(null)">Volver</button>
            <button class="btn btn-peligro" [disabled]="!motivo.trim()" (click)="cancelar(v)">Cancelar venta</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class VentasHistorialComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private alertas = inject(AlertasService);
  protected auth = inject(AuthService);

  readonly mx = dinero;
  readonly fecha = fechaHora;
  readonly metodo = ETIQUETA_METODO;

  desde = hoyISO(-7);
  hasta = hoyISO();
  folio = '';
  vendedorId: number | null = null;
  estado: EstadoVenta | '' = '';
  motivo = '';

  readonly ventas = signal<Venta[]>([]);
  readonly vendedores = signal<Usuario[]>([]);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly ticket = signal<Venta | null>(null);
  readonly aCancelar = signal<Venta | null>(null);

  ngOnInit(): void {
    if (this.auth.esAdmin()) {
      this.api.usuarios().subscribe((u) => this.vendedores.set(u));
    }
    this.buscar(0);
  }

  buscar(pagina: number) {
    this.api
      .ventas({
        desde: this.desde,
        hasta: this.hasta,
        folio: this.folio,
        vendedorId: this.vendedorId,
        estado: this.estado,
        page: pagina,
        size: 25,
      })
      .subscribe({
        next: (r) => {
          this.ventas.set(r.content);
          this.pagina.set(r.page);
          this.totalPaginas.set(r.totalPages);
        },
        error: (e) => this.toast.error(mensajeError(e)),
      });
  }

  verTicket(id: number) {
    this.api.venta(id).subscribe({
      next: (v) => this.ticket.set(v),
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  abrirCancelar(v: Venta) {
    this.motivo = '';
    this.aCancelar.set(v);
  }

  cancelar(v: Venta) {
    this.api.cancelarVenta(v.id, this.motivo.trim()).subscribe({
      next: () => {
        this.toast.ok(`Venta ${v.folio} cancelada`);
        this.aCancelar.set(null);
        this.buscar(this.pagina());
        this.alertas.refrescar();
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  exportar() {
    descargarCsv(
      `ventas_${this.desde}_${this.hasta}`,
      ['Folio', 'Fecha', 'Vendedor', 'Método de pago', 'Total', 'Estado'],
      this.ventas().map((v) => [v.folio, fechaHora(v.fecha), v.vendedorNombre, this.metodo[v.metodoPago], v.total, v.estado]),
    );
  }
}
