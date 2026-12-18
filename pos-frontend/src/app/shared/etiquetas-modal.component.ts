import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormatoCodigo } from '../core/models';
import { dinero, imprimir } from '../core/util';
import { BarcodeComponent } from './barcode.component';

export interface Etiqueta {
  codigo: string;
  formato: FormatoCodigo;
  nombre?: string | null;
  precio?: number | null;
}

/** Hoja de etiquetas con código de barras para imprimir y pegar en los productos. */
@Component({
  selector: 'app-etiquetas-modal',
  imports: [FormsModule, BarcodeComponent],
  template: `
    <div class="modal-fondo" (click)="cerrar.emit()">
      <div class="modal modal-lg" (click)="$event.stopPropagation()">
        <div class="modal-titulo no-print">
          <h3>Imprimir etiquetas</h3>
          <button class="btn-icono" (click)="cerrar.emit()">✕</button>
        </div>
        <div class="filtros no-print">
          <label class="campo">
            <span>Copias de cada código</span>
            <input class="input" type="number" min="1" max="200" [ngModel]="copias()" (ngModelChange)="copias.set(+$event || 1)" />
          </label>
          <label class="campo-check"><input type="checkbox" [ngModel]="conNombre()" (ngModelChange)="conNombre.set($event)" /> Nombre</label>
          <label class="campo-check"><input type="checkbox" [ngModel]="conPrecio()" (ngModelChange)="conPrecio.set($event)" /> Precio</label>
        </div>
        <div class="etiquetas-hoja">
          @for (e of lista(); track $index) {
            <div class="etiqueta">
              @if (conNombre() && e.nombre) {
                <div class="etiqueta-nombre">{{ e.nombre }}</div>
              }
              <app-barcode [valor]="e.codigo" [formato]="e.formato" [alto]="45" [ancho]="1.6" [tamTexto]="12" />
              @if (conPrecio() && e.precio) {
                <div class="etiqueta-precio">{{ mx(e.precio) }}</div>
              }
            </div>
          }
        </div>
        <div class="modal-acciones no-print">
          <span class="texto-suave">{{ lista().length }} etiqueta(s)</span>
          <span class="espaciador"></span>
          <button class="btn" (click)="cerrar.emit()">Cerrar</button>
          <button class="btn btn-primario" (click)="imprimir()">🖨️ Imprimir</button>
        </div>
      </div>
    </div>
  `,
})
export class EtiquetasModalComponent {
  readonly etiquetas = input.required<Etiqueta[]>();
  readonly cerrar = output<void>();

  readonly copias = signal(1);
  readonly conNombre = signal(true);
  readonly conPrecio = signal(true);
  readonly mx = dinero;

  readonly lista = computed(() => {
    const n = Math.min(Math.max(this.copias(), 1), 200);
    return this.etiquetas().flatMap((e) => Array.from({ length: n }, () => e));
  });

  imprimir() {
    imprimir('.etiquetas-hoja', 'etiquetas');
  }
}
