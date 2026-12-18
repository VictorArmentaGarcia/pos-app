import { Component, ElementRef, HostListener, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { AlertasService } from '../core/alertas.service';
import { ApiService } from '../core/api.service';
import { MetodoPago, Producto, Venta } from '../core/models';
import { ToastService } from '../core/toast.service';
import { ABREV_UNIDAD, ETIQUETA_METODO, ETIQUETA_TIPO, cantidad, dinero, mensajeError } from '../core/util';
import { ScannerComponent } from '../shared/scanner.component';
import { TicketModalComponent } from '../shared/ticket-modal.component';

interface Renglon {
  producto: Producto;
  cantidad: number;
}

const CARRITO_KEY = 'pos.carrito';

@Component({
  selector: 'app-venta',
  imports: [FormsModule, ScannerComponent, TicketModalComponent],
  template: `
    <div class="venta-layout">
      <!-- ============ Captura de productos ============ -->
      <section class="venta-izq">
        <div class="card">
          <div class="buscador">
            <input
              #buscador
              class="input input-grande"
              placeholder="Escanea el código o escribe el nombre…"
              [ngModel]="texto()"
              (ngModelChange)="onTexto($event)"
              (keydown.enter)="enter()"
              autocomplete="off"
              autofocus
            />
            <button class="btn btn-grande" (click)="scanner.set(true)" title="Escanear con cámara">📷</button>
          </div>

          @if (resultados().length > 0) {
            <div class="resultados">
              @for (p of resultados(); track p.id) {
                <button class="resultado" (click)="agregar(p)">
                  <span>
                    <strong>{{ p.nombre }}</strong>
                    <small class="texto-suave"> {{ p.codigoBarras ?? etiquetaTipo[p.tipo] }}</small>
                  </span>
                  <span class="resultado-der">
                    <span>{{ mx(p.precioVenta) }}/{{ abrev[p.unidadMedida] }}</span>
                    <small [class.texto-error]="p.bajoStock">Exist.: {{ cant(p.stock, p.unidadMedida) }}</small>
                  </span>
                </button>
              }
            </div>
          }
        </div>

        @if (rapidos().length > 0) {
          <div class="card">
            <div class="card-titulo">Acceso rápido (granel y sin código)</div>
            <div class="chips">
              @for (p of rapidos(); track p.id) {
                <button class="chip" (click)="agregar(p)">{{ p.nombre }}</button>
              }
            </div>
          </div>
        }

        <div class="card carrito">
          <div class="card-titulo">Productos en la venta ({{ carrito().length }})</div>
          @if (carrito().length === 0) {
            <p class="vacio">Escanea o busca un producto para comenzar.</p>
          } @else {
            <div class="tabla-scroll">
              <table class="tabla">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th class="der">Precio</th>
                    <th class="centro">Cantidad</th>
                    <th class="der">Importe</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (r of carrito(); track r.producto.id; let i = $index) {
                    <tr [class.fila-alerta]="r.cantidad > r.producto.stock">
                      <td>
                        <strong>{{ r.producto.nombre }}</strong>
                        @if (r.cantidad > r.producto.stock) {
                          <div class="texto-error"><small>Solo hay {{ cant(r.producto.stock, r.producto.unidadMedida) }}</small></div>
                        }
                      </td>
                      <td class="der">{{ mx(r.producto.precioVenta) }}</td>
                      <td class="centro">
                        <div class="cantidad-ctrl">
                          <button class="btn btn-sm" (click)="cambiarCantidad(i, -paso(r))">−</button>
                          <input
                            class="input input-cantidad"
                            type="number"
                            [step]="paso(r)"
                            min="0"
                            [ngModel]="r.cantidad"
                            (ngModelChange)="fijarCantidad(i, $event)"
                          />
                          <button class="btn btn-sm" (click)="cambiarCantidad(i, paso(r))">+</button>
                          <small>{{ abrev[r.producto.unidadMedida] }}</small>
                        </div>
                      </td>
                      <td class="der">{{ mx(importe(r)) }}</td>
                      <td><button class="btn-icono" (click)="quitar(i)" title="Quitar">🗑️</button></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      </section>

      <!-- ============ Cobro ============ -->
      <aside class="venta-der card">
        <div class="total-grande">
          <small>Total a cobrar</small>
          <div>{{ mx(total()) }}</div>
        </div>
        <div class="fila-dato"><span>Artículos</span><span>{{ articulos() }}</span></div>
        <div class="fila-dato"><span>Suma</span><span>{{ mx(suma()) }}</span></div>

        <label class="campo">
          <span>Descuento ($)</span>
          <input class="input" type="number" min="0" step="0.01" [ngModel]="descuento()" (ngModelChange)="descuento.set(+$event || 0)" />
        </label>

        <div class="campo">
          <span>Método de pago</span>
          <div class="segmentado">
            @for (m of metodos; track m) {
              <button [class.activo]="metodo() === m" (click)="metodo.set(m)">{{ etiquetaMetodo[m] }}</button>
            }
          </div>
        </div>

        @if (metodo() === 'EFECTIVO') {
          <label class="campo">
            <span>Recibido ($)</span>
            <input class="input input-grande" type="number" min="0" step="0.5" [ngModel]="recibido()" (ngModelChange)="recibido.set($event === '' || $event === null ? null : +$event)" />
          </label>
          <div class="chips">
            <button class="chip" (click)="recibido.set(total())">Exacto</button>
            @for (b of billetes; track b) {
              <button class="chip" (click)="recibido.set(b)">{{ mx(b) }}</button>
            }
          </div>
          <div class="fila-dato cambio" [class.texto-error]="cambio() < 0">
            <span>Cambio</span><span>{{ mx(cambio() < 0 ? 0 : cambio()) }}</span>
          </div>
        }

        <button class="btn btn-primario btn-bloque btn-grande" [disabled]="!puedeCobrar() || cobrando()" (click)="cobrar()">
          {{ cobrando() ? 'Registrando…' : 'Cobrar (F2)' }}
        </button>
        <button class="btn btn-bloque" [disabled]="carrito().length === 0" (click)="limpiar()">Cancelar venta</button>
      </aside>
    </div>

    <!-- Modal para productos a granel -->
    @if (granel(); as g) {
      <div class="modal-fondo" (click)="granel.set(null)">
        <form class="modal modal-sm" (click)="$event.stopPropagation()" (ngSubmit)="confirmarGranel()">
          <div class="modal-titulo">
            <h3>{{ g.nombre }}</h3>
            <button type="button" class="btn-icono" (click)="granel.set(null)">✕</button>
          </div>
          <p class="texto-suave">
            Precio: {{ mx(g.precioVenta) }} por {{ g.unidadMedida === 'LITRO' ? 'litro' : 'kilo' }} · Existencia: {{ cant(g.stock, g.unidadMedida) }}
          </p>
          <div class="segmentado">
            <button type="button" [class.activo]="modoGranel() === 'mayor'" (click)="modoGranel.set('mayor')">{{ abrev[g.unidadMedida] }}</button>
            <button type="button" [class.activo]="modoGranel() === 'menor'" (click)="modoGranel.set('menor')">{{ g.unidadMedida === 'LITRO' ? 'ml' : 'g' }}</button>
            <button type="button" [class.activo]="modoGranel() === 'importe'" (click)="modoGranel.set('importe')">$ Importe</button>
          </div>
          <label class="campo">
            <span>
              @switch (modoGranel()) {
                @case ('mayor') { Cantidad en {{ abrev[g.unidadMedida] }} }
                @case ('menor') { Cantidad en {{ g.unidadMedida === 'LITRO' ? 'mililitros' : 'gramos' }} }
                @case ('importe') { ¿Cuánto dinero quiere el cliente? }
              }
            </span>
            <input #inputGranel class="input input-grande" type="number" min="0" step="any" name="valorGranel" [(ngModel)]="valorGranel" required />
          </label>
          <div class="fila-dato"><span>Cantidad</span><strong>{{ cant(cantidadGranel(), g.unidadMedida) }}</strong></div>
          <div class="fila-dato"><span>Importe</span><strong>{{ mx(cantidadGranel() * g.precioVenta) }}</strong></div>
          <div class="modal-acciones">
            <button type="button" class="btn" (click)="granel.set(null)">Cancelar</button>
            <button class="btn btn-primario" type="submit" [disabled]="cantidadGranel() <= 0">Agregar</button>
          </div>
        </form>
      </div>
    }

    @if (scanner()) {
      <app-scanner (leido)="onEscaneo($event)" (cerrar)="scanner.set(false)" />
    }

    @if (ventaRealizada(); as v) {
      <app-ticket-modal [venta]="v" (cerrar)="cerrarTicket()" />
    }
  `,
})
export class VentaComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private alertas = inject(AlertasService);
  private buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');
  private inputGranel = viewChild<ElementRef<HTMLInputElement>>('inputGranel');

  readonly mx = dinero;
  readonly cant = cantidad;
  readonly abrev = ABREV_UNIDAD;
  readonly etiquetaTipo = ETIQUETA_TIPO;
  readonly etiquetaMetodo = ETIQUETA_METODO;
  readonly metodos: MetodoPago[] = ['EFECTIVO', 'TARJETA', 'TRANSFERENCIA'];
  readonly billetes = [50, 100, 200, 500, 1000];

  readonly texto = signal('');
  readonly resultados = signal<Producto[]>([]);
  readonly rapidos = signal<Producto[]>([]);
  readonly carrito = signal<Renglon[]>(this.leerCarrito());
  readonly descuento = signal(0);
  readonly metodo = signal<MetodoPago>('EFECTIVO');
  readonly recibido = signal<number | null>(null);
  readonly cobrando = signal(false);
  readonly scanner = signal(false);
  readonly ventaRealizada = signal<Venta | null>(null);

  readonly granel = signal<Producto | null>(null);
  readonly modoGranel = signal<'mayor' | 'menor' | 'importe'>('mayor');
  valorGranel: number | null = null;

  readonly suma = computed(() =>
    this.carrito().reduce((acc, r) => acc + this.importe(r), 0),
  );
  readonly total = computed(() => Math.max(0, this.redondear(this.suma() - (this.descuento() || 0))));
  readonly articulos = computed(() =>
    this.carrito().reduce((acc, r) => acc + (r.producto.unidadMedida === 'PIEZA' ? r.cantidad : 1), 0),
  );
  readonly cambio = computed(() => this.redondear((this.recibido() ?? this.total()) - this.total()));
  readonly puedeCobrar = computed(
    () =>
      this.carrito().length > 0 &&
      this.carrito().every((r) => r.cantidad > 0) &&
      this.descuento() <= this.suma() &&
      (this.metodo() !== 'EFECTIVO' || this.cambio() >= 0),
  );

  private busquedaTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Conserva la venta en curso si se recarga la página.
    effect(() => localStorage.setItem(CARRITO_KEY, JSON.stringify(this.carrito())));
  }

  ngOnInit(): void {
    this.api.productos({ tipo: 'A_GRANEL', size: 30 }).subscribe((r) => this.agregarRapidos(r.content));
    this.api.productos({ tipo: 'SIN_CODIGO', size: 30 }).subscribe((r) => this.agregarRapidos(r.content));
  }

  @HostListener('window:keydown', ['$event'])
  atajos(e: KeyboardEvent) {
    if (e.key === 'F2') {
      e.preventDefault();
      if (this.puedeCobrar()) this.cobrar();
    }
  }

  // ---------------- búsqueda ----------------

  onTexto(valor: string) {
    this.texto.set(valor);
    if (this.busquedaTimer) clearTimeout(this.busquedaTimer);
    const q = valor.trim();
    if (q.length < 2) {
      this.resultados.set([]);
      return;
    }
    this.busquedaTimer = setTimeout(() => {
      this.api.productos({ q, size: 10 }).subscribe((r) => this.resultados.set(r.content));
    }, 300);
  }

  /** Enter en el buscador: los lectores USB escriben el código y mandan Enter. */
  enter() {
    const q = this.texto().trim();
    if (!q) return;
    if (this.busquedaTimer) clearTimeout(this.busquedaTimer);
    this.buscarCodigo(q, true);
  }

  onEscaneo(codigo: string) {
    this.scanner.set(false);
    this.buscarCodigo(codigo.trim(), false);
  }

  private buscarCodigo(q: string, desdeTeclado: boolean) {
    this.api.productoPorCodigo(q).subscribe({
      next: (p) => {
        this.agregar(p);
      },
      error: (e: HttpErrorResponse) => {
        if (e.status !== 404) {
          this.toast.error(mensajeError(e));
          return;
        }
        // No es un código: buscar por nombre
        this.api.productos({ q, size: 10 }).subscribe((r) => {
          if (r.content.length === 1 && desdeTeclado) {
            this.agregar(r.content[0]);
          } else if (r.content.length === 0) {
            this.toast.error(`No se encontró "${q}"`);
            this.resultados.set([]);
          } else {
            this.texto.set(q);
            this.resultados.set(r.content);
          }
        });
      },
    });
  }

  // ---------------- carrito ----------------

  agregar(p: Producto) {
    if (p.unidadMedida !== 'PIEZA') {
      this.valorGranel = null;
      this.modoGranel.set('mayor');
      this.granel.set(p);
      setTimeout(() => this.inputGranel()?.nativeElement.focus(), 50);
      return;
    }
    this.sumarAlCarrito(p, 1);
  }

  cantidadGranel(): number {
    const g = this.granel();
    const v = Number(this.valorGranel ?? 0);
    if (!g || !(v > 0)) return 0;
    switch (this.modoGranel()) {
      case 'mayor':
        return Math.round(v * 1000) / 1000;
      case 'menor':
        return Math.round(v) / 1000;
      case 'importe':
        return Math.round((v / g.precioVenta) * 1000) / 1000;
    }
  }

  confirmarGranel() {
    const g = this.granel();
    const c = this.cantidadGranel();
    if (g && c > 0) this.sumarAlCarrito(g, c);
    this.granel.set(null);
  }

  private sumarAlCarrito(p: Producto, cantidad: number) {
    this.carrito.update((lista) => {
      const i = lista.findIndex((r) => r.producto.id === p.id);
      if (i >= 0) {
        const copia = [...lista];
        copia[i] = { producto: p, cantidad: this.redondear3(copia[i].cantidad + cantidad) };
        return copia;
      }
      return [...lista, { producto: p, cantidad }];
    });
    if (p.stock < cantidad) {
      this.toast.error(`${p.nombre}: solo hay ${this.cant(p.stock, p.unidadMedida)} en almacén`);
    } else if (p.bajoStock) {
      this.toast.aviso(`⚠️ ${p.nombre} se está agotando (quedan ${this.cant(p.stock, p.unidadMedida)})`);
    }
    this.texto.set('');
    this.resultados.set([]);
    this.enfocarBuscador();
  }

  paso(r: Renglon): number {
    return r.producto.unidadMedida === 'PIEZA' ? 1 : 0.1;
  }

  cambiarCantidad(i: number, delta: number) {
    const actual = this.carrito()[i];
    this.fijarCantidad(i, this.redondear3(actual.cantidad + delta));
  }

  fijarCantidad(i: number, valor: number | string) {
    let n = Number(valor);
    if (!Number.isFinite(n) || n < 0) n = 0;
    this.carrito.update((lista) => {
      const copia = [...lista];
      const r = copia[i];
      copia[i] = { ...r, cantidad: r.producto.unidadMedida === 'PIEZA' ? Math.round(n) : this.redondear3(n) };
      return copia;
    });
  }

  quitar(i: number) {
    this.carrito.update((l) => l.filter((_, idx) => idx !== i));
  }

  importe(r: Renglon): number {
    return this.redondear(r.producto.precioVenta * r.cantidad);
  }

  limpiar() {
    this.carrito.set([]);
    this.descuento.set(0);
    this.recibido.set(null);
    this.metodo.set('EFECTIVO');
    this.enfocarBuscador();
  }

  // ---------------- cobro ----------------

  cobrar() {
    if (!this.puedeCobrar() || this.cobrando()) return;
    this.cobrando.set(true);
    this.api
      .crearVenta({
        items: this.carrito().map((r) => ({ productoId: r.producto.id, cantidad: r.cantidad })),
        metodoPago: this.metodo(),
        montoRecibido: this.metodo() === 'EFECTIVO' ? (this.recibido() ?? this.total()) : null,
        descuento: this.descuento() || 0,
      })
      .subscribe({
        next: (v) => {
          this.cobrando.set(false);
          this.ventaRealizada.set(v);
          this.limpiar();
          this.toast.ok(`Venta ${v.folio} registrada`);
          this.alertas.refrescar();
        },
        error: (e) => {
          this.cobrando.set(false);
          this.toast.error(mensajeError(e, 'No se pudo registrar la venta'));
        },
      });
  }

  cerrarTicket() {
    this.ventaRealizada.set(null);
    this.enfocarBuscador();
  }

  // ---------------- utilidades ----------------

  private agregarRapidos(lista: Producto[]) {
    this.rapidos.update((actual) => {
      const ids = new Set(actual.map((p) => p.id));
      return [...actual, ...lista.filter((p) => !ids.has(p.id))].sort((a, b) => a.nombre.localeCompare(b.nombre));
    });
  }

  private enfocarBuscador() {
    setTimeout(() => this.buscador()?.nativeElement.focus(), 30);
  }

  private redondear(n: number) {
    return Math.round(n * 100) / 100;
  }

  private redondear3(n: number) {
    return Math.round(n * 1000) / 1000;
  }

  private leerCarrito(): Renglon[] {
    try {
      return JSON.parse(localStorage.getItem(CARRITO_KEY) ?? '[]') as Renglon[];
    } catch {
      return [];
    }
  }
}
