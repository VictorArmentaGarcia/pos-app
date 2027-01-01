import { Component, Injectable, inject, input, output, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { Negocio, Venta } from '../core/models';
import { ETIQUETA_METODO, cantidad, dinero, fechaHora, imprimir } from '../core/util';
import { BarcodeComponent } from './barcode.component';

/** Datos del negocio (se piden una sola vez al servidor). */
@Injectable({ providedIn: 'root' })
export class NegocioService {
  private api = inject(ApiService);
  readonly negocio = signal<Negocio | null>(null);
  private cargando = false;

  cargar(): void {
    if (this.negocio() || this.cargando) return;
    this.cargando = true;
    this.api.negocio().subscribe({
      next: (n) => this.negocio.set(n),
      error: () => (this.cargando = false),
    });
  }
}

const ANCHO_KEY = 'pos.anchoTicket';

/** Vista previa del ticket con botón para mandarlo a la impresora (térmica 58/80 mm o normal). */
@Component({
  selector: 'app-ticket-modal',
  imports: [BarcodeComponent],
  template: `
    <div class="modal-fondo" (click)="cerrar.emit()">
      <div class="modal modal-ticket" (click)="$event.stopPropagation()">
        <div class="modal-titulo no-print">
          <h3>Ticket {{ venta().folio }}</h3>
          <button class="btn-icono" (click)="cerrar.emit()" aria-label="Cerrar">✕</button>
        </div>

        <div class="ticket-contenedor">
          <div class="ticket" [class.ticket-58]="ancho() === 58" [class.ticket-80]="ancho() === 80">
            @if (negocio(); as n) {
              <div class="t-centro t-negrita t-grande">{{ n.nombre }}</div>
              <div class="t-centro">{{ n.direccion }}</div>
              <!-- <div class="t-centro">Tel: {{ n.telefono }} · RFC: {{ n.rfc }}</div> -->
              <div class="t-centro">Tel: {{ n.telefono }}</div>
            }
            <div class="t-linea"></div>
            <div class="t-fila"><span>Folio:</span><span class="t-negrita">{{ venta().folio }}</span></div>
            <div class="t-fila"><span>Fecha:</span><span>{{ fecha(venta().fecha) }}</span></div>
            <div class="t-fila"><span>Vendedor:</span><span>{{ venta().vendedorNombre }}</span></div>
            @if (venta().estado === 'CANCELADA') {
              <div class="t-centro t-negrita t-cancelada">*** VENTA CANCELADA ***</div>
            }
            <div class="t-linea"></div>
            @for (d of venta().detalles; track d.id) {
              <div class="t-item">
                <div>{{ d.nombreProducto }}</div>
                <div class="t-fila">
                  <span>{{ cant(d.cantidad, d.unidadMedida) }} x {{ mx(d.precioUnitario) }}</span>
                  <span>{{ mx(d.importe) }}</span>
                </div>
              </div>
            }
            <div class="t-linea"></div>
            @if (venta().impuestos > 0) {
              <div class="t-fila"><span>Subtotal</span><span>{{ mx(venta().subtotal) }}</span></div>
              <div class="t-fila"><span>IVA</span><span>{{ mx(venta().impuestos) }}</span></div>
            }
            @if (venta().descuento > 0) {
              <div class="t-fila"><span>Descuento</span><span>-{{ mx(venta().descuento) }}</span></div>
            }
            <div class="t-fila t-negrita t-grande"><span>TOTAL</span><span>{{ mx(venta().total) }}</span></div>
            <div class="t-fila"><span>{{ metodo[venta().metodoPago] }}</span><span>{{ mx(venta().montoRecibido) }}</span></div>
            @if (venta().metodoPago === 'EFECTIVO') {
              <div class="t-fila"><span>Cambio</span><span>{{ mx(venta().cambio) }}</span></div>
            }
            <div class="t-linea"></div>
            <div class="t-centro">
              <app-barcode [valor]="venta().folio" [alto]="40" [ancho]="1.4" [tamTexto]="11" />
            </div>
            @if (negocio(); as n) {
              <div class="t-centro">{{ n.mensajeTicket }}</div>
            }
          </div>
        </div>

        <div class="modal-acciones no-print">
          <label class="campo-inline">
            Papel
            <select class="input" (change)="cambiarAncho($any($event.target).value)">
              <option value="58" [selected]="ancho() === 58">58 mm</option>
              <option value="80" [selected]="ancho() === 80">80 mm</option>
              <option value="0" [selected]="ancho() === 0">Carta / A4</option>
            </select>
          </label>
          <span class="espaciador"></span>
          <button class="btn" (click)="cerrar.emit()">Cerrar</button>
          <button class="btn btn-primario" (click)="imprimir()">🖨️ Imprimir</button>
        </div>
      </div>
    </div>
  `,
})
export class TicketModalComponent {
  readonly venta = input.required<Venta>();
  readonly cerrar = output<void>();

  private negocioService = inject(NegocioService);
  readonly negocio = this.negocioService.negocio;
  readonly ancho = signal<number>(Number(localStorage.getItem(ANCHO_KEY) ?? 80));
  readonly metodo = ETIQUETA_METODO;

  constructor() {
    this.negocioService.cargar();
  }

  mx = dinero;
  cant = cantidad;
  fecha = fechaHora;

  cambiarAncho(v: string) {
    this.ancho.set(Number(v));
    localStorage.setItem(ANCHO_KEY, v);
  }

  imprimir() {
    imprimir('.modal-ticket .ticket', 'ticket');
  }
}
