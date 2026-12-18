import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { CodigoBarras, FormatoCodigo, Producto } from '../core/models';
import { ToastService } from '../core/toast.service';
import { ETIQUETA_TIPO, dinero, fechaHora, mensajeError } from '../core/util';
import { BarcodeComponent } from '../shared/barcode.component';
import { Etiqueta, EtiquetasModalComponent } from '../shared/etiquetas-modal.component';

@Component({
  selector: 'app-codigos',
  imports: [FormsModule, BarcodeComponent, EtiquetasModalComponent],
  template: `
    <div class="pagina-encabezado">
      <h2>Generador de códigos de barras</h2>
    </div>

    <div class="grid-codigos">
      <div class="card">
        <div class="card-titulo">Generar nuevos códigos</div>
        <p class="texto-suave">
          Los EAN-13 usan el prefijo <code>20</code>, reservado para uso interno de tiendas, así que no chocan con códigos comerciales.
          Todos los códigos quedan guardados en la base de datos.
        </p>
        <div class="grid-2">
          <label class="campo">
            <span>Formato</span>
            <select class="input" [(ngModel)]="formato">
              <option value="EAN13">EAN-13 (numérico)</option>
              <option value="CODE128">CODE 128 (INT…)</option>
            </select>
          </label>
          <label class="campo">
            <span>Cantidad</span>
            <input class="input" type="number" min="1" max="100" [(ngModel)]="cantidad" [disabled]="!!productoAsignar()" />
          </label>
        </div>
        <div class="campo">
          <span>Asignar a un producto (opcional)</span>
          @if (productoAsignar(); as p) {
            <div class="seleccion">
              <span><strong>{{ p.nombre }}</strong> <small class="texto-suave">{{ p.codigoBarras ? '(reemplaza ' + p.codigoBarras + ')' : '' }}</small></span>
              <button class="btn btn-sm" (click)="productoAsignar.set(null)">Quitar</button>
            </div>
          } @else {
            <button class="btn" (click)="abrirSelector(null)">Elegir producto…</button>
          }
        </div>
        <button class="btn btn-primario btn-bloque" (click)="generar()" [disabled]="generando()">
          {{ generando() ? 'Generando…' : 'Generar' }}
        </button>

        @if (recienGenerados().length > 0) {
          <div class="generados">
            <div class="fila-dato">
              <strong>Generados ({{ recienGenerados().length }})</strong>
              <button class="btn btn-sm" (click)="imprimirLista(recienGenerados())">🖨️ Imprimir</button>
            </div>
            <div class="mini-codigos">
              @for (c of recienGenerados(); track c.id) {
                <div class="mini-codigo">
                  <app-barcode [valor]="c.codigo" [formato]="c.formato" [alto]="35" [ancho]="1.2" [tamTexto]="11" />
                  @if (c.productoNombre) { <small>{{ c.productoNombre }}</small> }
                </div>
              }
            </div>
          </div>
        }
      </div>

      <div class="card">
        <div class="card-titulo">Códigos almacenados</div>
        <div class="filtros">
          <input class="input" [(ngModel)]="q" placeholder="Buscar código" (keydown.enter)="buscar(0)" />
          <label class="campo-check"><input type="checkbox" [(ngModel)]="soloLibres" (ngModelChange)="buscar(0)" /> Solo sin asignar</label>
          <button class="btn" (click)="buscar(0)">Buscar</button>
          <span class="espaciador"></span>
          <button class="btn" [disabled]="seleccionados().length === 0" (click)="imprimirLista(seleccionados())">
            🖨️ Imprimir seleccionados ({{ seleccionados().length }})
          </button>
        </div>
        <div class="tabla-scroll">
          <table class="tabla">
            <thead>
              <tr>
                <th><input type="checkbox" [checked]="todosMarcados()" (change)="marcarTodos($any($event.target).checked)" /></th>
                <th>Código</th>
                <th>Formato</th>
                <th>Producto</th>
                <th>Generado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (c of codigos(); track c.id) {
                <tr>
                  <td><input type="checkbox" [checked]="marcados().has(c.id)" (change)="marcar(c.id)" /></td>
                  <td><app-barcode [valor]="c.codigo" [formato]="c.formato" [alto]="28" [ancho]="1" [tamTexto]="10" /></td>
                  <td>{{ c.formato === 'EAN13' ? 'EAN-13' : 'CODE 128' }}</td>
                  <td>
                    @if (c.productoNombre) { {{ c.productoNombre }} } @else { <span class="badge badge-verde">Libre</span> }
                  </td>
                  <td><small>{{ fecha(c.fechaGeneracion) }}<br />{{ c.generadoPor }}</small></td>
                  <td class="acciones">
                    @if (c.productoId) {
                      <button class="btn btn-sm" (click)="liberar(c)">Liberar</button>
                    } @else {
                      <button class="btn btn-sm" (click)="abrirSelector(c)">Asignar</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="vacio">No hay códigos.</td></tr>
              }
            </tbody>
          </table>
        </div>
        @if (totalPaginas() > 1) {
          <div class="paginacion">
            <button class="btn btn-sm" [disabled]="pagina() === 0" (click)="buscar(pagina() - 1)">‹</button>
            <span>{{ pagina() + 1 }} / {{ totalPaginas() }}</span>
            <button class="btn btn-sm" [disabled]="pagina() + 1 >= totalPaginas()" (click)="buscar(pagina() + 1)">›</button>
          </div>
        }
      </div>
    </div>

    <!-- Selector de producto -->
    @if (selectorAbierto()) {
      <div class="modal-fondo" (click)="selectorAbierto.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-titulo">
            <h3>{{ codigoAsignar() ? 'Asignar ' + codigoAsignar()!.codigo + ' a…' : 'Elegir producto' }}</h3>
            <button class="btn-icono" (click)="selectorAbierto.set(false)">✕</button>
          </div>
          <input class="input" [(ngModel)]="qProducto" (ngModelChange)="buscarProductos()" placeholder="Buscar producto por nombre" autofocus />
          <div class="resultados">
            @for (p of productosEncontrados(); track p.id) {
              <button class="resultado" (click)="elegirProducto(p)">
                <span><strong>{{ p.nombre }}</strong> <small class="texto-suave">{{ etiquetaTipo[p.tipo] }}</small></span>
                <small>{{ p.codigoBarras ?? 'sin código' }}</small>
              </button>
            } @empty {
              <p class="vacio">Escribe para buscar.</p>
            }
          </div>
        </div>
      </div>
    }

    @if (etiquetas(); as e) {
      <app-etiquetas-modal [etiquetas]="e" (cerrar)="etiquetas.set(null)" />
    }
  `,
})
export class CodigosComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);

  readonly fecha = fechaHora;
  readonly mx = dinero;
  readonly etiquetaTipo = ETIQUETA_TIPO;

  formato: FormatoCodigo = 'EAN13';
  cantidad = 1;
  q = '';
  soloLibres = false;
  qProducto = '';

  readonly generando = signal(false);
  readonly recienGenerados = signal<CodigoBarras[]>([]);
  readonly codigos = signal<CodigoBarras[]>([]);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly marcados = signal<Set<number>>(new Set());
  readonly productoAsignar = signal<Producto | null>(null);
  readonly codigoAsignar = signal<CodigoBarras | null>(null);
  readonly selectorAbierto = signal(false);
  readonly productosEncontrados = signal<Producto[]>([]);
  readonly etiquetas = signal<Etiqueta[] | null>(null);

  readonly seleccionados = computed(() => this.codigos().filter((c) => this.marcados().has(c.id)));
  readonly todosMarcados = computed(() => this.codigos().length > 0 && this.seleccionados().length === this.codigos().length);

  private timer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.buscar(0);
  }

  buscar(pagina: number) {
    this.api.codigos({ q: this.q, soloLibres: this.soloLibres, page: pagina, size: 30 }).subscribe({
      next: (r) => {
        this.codigos.set(r.content);
        this.pagina.set(r.page);
        this.totalPaginas.set(r.totalPages);
        this.marcados.set(new Set());
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  generar() {
    const p = this.productoAsignar();
    const n = p ? 1 : Math.min(Math.max(Number(this.cantidad) || 1, 1), 100);
    this.generando.set(true);
    this.api.generarCodigos(this.formato, n, p?.id ?? null).subscribe({
      next: (lista) => {
        this.generando.set(false);
        this.recienGenerados.set(lista);
        this.productoAsignar.set(null);
        this.toast.ok(`${lista.length} código(s) generado(s) y guardado(s)`);
        this.buscar(0);
      },
      error: (e) => {
        this.generando.set(false);
        this.toast.error(mensajeError(e));
      },
    });
  }

  marcar(id: number) {
    this.marcados.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  marcarTodos(valor: boolean) {
    this.marcados.set(valor ? new Set(this.codigos().map((c) => c.id)) : new Set());
  }

  imprimirLista(lista: CodigoBarras[]) {
    this.etiquetas.set(lista.map((c) => ({ codigo: c.codigo, formato: c.formato, nombre: c.productoNombre })));
  }

  liberar(c: CodigoBarras) {
    if (!confirm(`¿Quitar el código ${c.codigo} de "${c.productoNombre}"?`)) return;
    this.api.liberarCodigo(c.id).subscribe({
      next: () => {
        this.toast.ok('Código liberado');
        this.buscar(this.pagina());
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  // ---------- selector de producto ----------

  abrirSelector(codigo: CodigoBarras | null) {
    this.codigoAsignar.set(codigo);
    this.qProducto = '';
    this.productosEncontrados.set([]);
    this.selectorAbierto.set(true);
  }

  buscarProductos() {
    if (this.timer) clearTimeout(this.timer);
    const q = this.qProducto.trim();
    if (q.length < 2) {
      this.productosEncontrados.set([]);
      return;
    }
    this.timer = setTimeout(() => {
      this.api.productos({ q, size: 15 }).subscribe((r) => this.productosEncontrados.set(r.content));
    }, 300);
  }

  elegirProducto(p: Producto) {
    const codigo = this.codigoAsignar();
    this.selectorAbierto.set(false);
    if (!codigo) {
      this.productoAsignar.set(p);
      this.cantidad = 1;
      return;
    }
    this.api.asignarCodigo(codigo.id, p.id).subscribe({
      next: () => {
        this.toast.ok(`Código ${codigo.codigo} asignado a ${p.nombre}`);
        this.buscar(this.pagina());
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }
}
