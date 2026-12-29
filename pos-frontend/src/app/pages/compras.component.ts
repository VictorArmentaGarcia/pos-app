import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AlertasService } from '../core/alertas.service';
import { ApiService } from '../core/api.service';
import { Compra, EstadoCompra, Producto, Proveedor } from '../core/models';
import { ToastService } from '../core/toast.service';
import { ABREV_UNIDAD, cantidad, descargarCsv, dinero, fechaHora, hoyISO, mensajeError } from '../core/util';
import { ScannerComponent } from '../shared/scanner.component';
import { NegocioService } from '../shared/ticket-modal.component';

interface RenglonCompra {
  producto: Producto;
  cantidad: number;
  costo: number;
}

@Component({
  selector: 'app-compras',
  imports: [FormsModule, ScannerComponent],
  template: `
    <div class="pagina-encabezado">
      <h2>Compras a proveedores</h2>
    </div>

    <div class="tabs">
      <button [class.activo]="vista() === 'nueva'" (click)="vista.set('nueva')">➕ Nueva compra</button>
      <button [class.activo]="vista() === 'historial'" (click)="verHistorial()">📋 Historial</button>
    </div>

    <!-- ===================== NUEVA COMPRA ===================== -->
    @if (vista() === 'nueva') {
      <div class="venta-layout">
        <section class="venta-izq">
          <div class="card">
            <div class="grid-2">
              <label class="campo">
                <span>Proveedor *</span>
                <select class="input" [(ngModel)]="proveedorId">
                  <option [ngValue]="null">— Selecciona —</option>
                  @for (p of proveedores(); track p.id) {
                    <option [ngValue]="p.id">{{ p.nombre }}</option>
                  }
                </select>
              </label>
              <label class="campo">
                <span>No. de factura / nota</span>
                <input class="input" [(ngModel)]="numeroFactura" maxlength="60" />
              </label>
              <label class="campo">
                <span>Fecha de la factura</span>
                <input class="input" type="date" [(ngModel)]="fechaFactura" />
              </label>
              <label class="campo">
                <span>Notas</span>
                <input class="input" [(ngModel)]="notas" maxlength="500" />
              </label>
            </div>
            @if (proveedores().length === 0) {
              <p class="texto-error">No hay proveedores activos. Regístralos primero en el menú Proveedores.</p>
            }
          </div>

          <div class="card">
            <div class="buscador">
              <input
                class="input input-grande"
                placeholder="Escanea o busca el producto a comprar…"
                [ngModel]="texto()"
                (ngModelChange)="onTexto($event)"
                (keydown.enter)="enter()"
                autocomplete="off"
              />
              <button class="btn btn-grande" (click)="scanner.set(true)" title="Escanear con cámara">📷</button>
            </div>
            @if (resultados().length > 0) {
              <div class="resultados">
                @for (p of resultados(); track p.id) {
                  <button class="resultado" (click)="agregar(p)">
                    <span><strong>{{ p.nombre }}</strong> <small class="texto-suave">{{ p.codigoBarras ?? '' }}</small></span>
                    <span class="resultado-der">
                      <span>Costo: {{ mx(p.precioCompra) }}/{{ abrev[p.unidadMedida] }}</span>
                      <small [class.texto-error]="p.bajoStock">Exist.: {{ cant(p.stock, p.unidadMedida) }}</small>
                    </span>
                  </button>
                }
              </div>
            }
          </div>

          <div class="card">
            <div class="card-titulo">Productos de la compra ({{ renglones().length }})</div>
            @if (renglones().length === 0) {
              <p class="vacio">Agrega los productos que llegaron en la factura.</p>
            } @else {
              <div class="tabla-scroll">
                <table class="tabla">
                  <thead>
                    <tr><th>Producto</th><th class="der">Existencia</th><th class="centro">Cantidad</th><th class="centro">Costo unitario</th><th class="der">Importe</th><th></th></tr>
                  </thead>
                  <tbody>
                    @for (r of renglones(); track r.producto.id; let i = $index) {
                      <tr>
                        <td><strong>{{ r.producto.nombre }}</strong></td>
                        <td class="der">{{ cant(r.producto.stock, r.producto.unidadMedida) }}</td>
                        <td class="centro">
                          <div class="cantidad-ctrl">
                            <input class="input input-cantidad" type="number" min="0" [step]="r.producto.unidadMedida === 'PIEZA' ? 1 : 0.001"
                              [ngModel]="r.cantidad" (ngModelChange)="actualizar(i, 'cantidad', $event)" />
                            <small>{{ abrev[r.producto.unidadMedida] }}</small>
                          </div>
                        </td>
                        <td class="centro">
                          <input class="input input-cantidad" type="number" min="0" step="0.01"
                            [ngModel]="r.costo" (ngModelChange)="actualizar(i, 'costo', $event)" />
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

        <aside class="venta-der card">
          <div class="total-grande">
            <small>Total de la compra</small>
            <div>{{ mx(suma()) }}</div>
          </div>
          @if (incluyenIva && tasaIva() > 0) {
            <div class="fila-dato"><span>Subtotal</span><span>{{ mx(suma() / (1 + tasaIva())) }}</span></div>
            <div class="fila-dato"><span>IVA</span><span>{{ mx(suma() - suma() / (1 + tasaIva())) }}</span></div>
          }
          <div class="fila-dato"><span>Productos</span><span>{{ renglones().length }}</span></div>
          <label class="campo-check"><input type="checkbox" [(ngModel)]="incluyenIva" /> Los costos incluyen IVA</label>
          <label class="campo-check"><input type="checkbox" [(ngModel)]="actualizarCosto" /> Actualizar el costo de los productos</label>
          <p class="texto-suave"><small>Al registrar, las cantidades se suman a las existencias del almacén.</small></p>
          <button class="btn btn-primario btn-bloque btn-grande" [disabled]="!puedeRegistrar() || guardando()" (click)="registrar()">
            {{ guardando() ? 'Registrando…' : 'Registrar compra' }}
          </button>
          <button class="btn btn-bloque" [disabled]="renglones().length === 0" (click)="limpiar()">Vaciar</button>
        </aside>
      </div>
    }

    <!-- ===================== HISTORIAL ===================== -->
    @if (vista() === 'historial') {
      <div class="card filtros">
        <label class="campo"><span>Desde</span><input class="input" type="date" [(ngModel)]="hDesde" /></label>
        <label class="campo"><span>Hasta</span><input class="input" type="date" [(ngModel)]="hHasta" /></label>
        <label class="campo">
          <span>Proveedor</span>
          <select class="input" [(ngModel)]="hProveedor">
            <option [ngValue]="null">Todos</option>
            @for (p of proveedores(); track p.id) {
              <option [ngValue]="p.id">{{ p.nombre }}</option>
            }
          </select>
        </label>
        <label class="campo">
          <span>Estado</span>
          <select class="input" [(ngModel)]="hEstado">
            <option value="">Todos</option>
            <option value="REGISTRADA">Registradas</option>
            <option value="CANCELADA">Canceladas</option>
          </select>
        </label>
        <label class="campo"><span>Folio / factura</span><input class="input" [(ngModel)]="hQ" (keydown.enter)="buscar(0)" /></label>
        <button class="btn btn-primario" (click)="buscar(0)">Buscar</button>
        <button class="btn" (click)="exportar()" [disabled]="compras().length === 0">⬇️ CSV</button>
      </div>

      <div class="card">
        <div class="tabla-scroll">
          <table class="tabla">
            <thead>
              <tr><th>Folio</th><th>Fecha</th><th>Proveedor</th><th>Factura</th><th class="der">Total</th><th>Estado</th><th></th></tr>
            </thead>
            <tbody>
              @for (c of compras(); track c.id) {
                <tr>
                  <td><strong>{{ c.folio }}</strong></td>
                  <td>{{ fecha(c.fecha) }}</td>
                  <td>{{ c.proveedorNombre }}</td>
                  <td>{{ c.numeroFactura ?? '—' }}</td>
                  <td class="der">{{ mx(c.total) }}</td>
                  <td>
                    <span class="badge" [class.badge-verde]="c.estado === 'REGISTRADA'" [class.badge-rojo]="c.estado === 'CANCELADA'">
                      {{ c.estado === 'REGISTRADA' ? 'Registrada' : 'Cancelada' }}
                    </span>
                  </td>
                  <td class="acciones">
                    <button class="btn btn-sm" (click)="verDetalle(c.id)">Ver</button>
                    @if (c.estado === 'REGISTRADA') {
                      <button class="btn btn-sm btn-peligro" (click)="abrirCancelar(c)">Cancelar</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="vacio">Sin compras en el periodo.</td></tr>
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
    }

    <!-- Detalle -->
    @if (detalle(); as c) {
      <div class="modal-fondo" (click)="detalle.set(null)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-titulo">
            <h3>Compra {{ c.folio }}</h3>
            <button class="btn-icono" (click)="detalle.set(null)">✕</button>
          </div>
          <div class="grid-2">
            <p><strong>Proveedor:</strong> {{ c.proveedorNombre }}<br /><strong>Factura:</strong> {{ c.numeroFactura ?? '—' }} {{ c.fechaFactura ? '(' + c.fechaFactura + ')' : '' }}</p>
            <p><strong>Registrada:</strong> {{ fecha(c.fecha) }} por {{ c.usuario }}<br />
              <strong>Estado:</strong> {{ c.estado === 'REGISTRADA' ? 'Registrada' : 'Cancelada — ' + (c.motivoCancelacion ?? '') }}</p>
          </div>
          @if (c.notas) { <p class="texto-suave">{{ c.notas }}</p> }
          <div class="tabla-scroll">
            <table class="tabla">
              <thead><tr><th>Producto</th><th class="der">Cantidad</th><th class="der">Costo</th><th class="der">Importe</th></tr></thead>
              <tbody>
                @for (d of c.detalles; track d.id) {
                  <tr><td>{{ d.nombreProducto }}</td><td class="der">{{ cant(d.cantidad, d.unidadMedida) }}</td><td class="der">{{ mx(d.costoUnitario) }}</td><td class="der">{{ mx(d.importe) }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          <div class="fila-dato"><span>Subtotal</span><span>{{ mx(c.subtotal) }}</span></div>
          <div class="fila-dato"><span>IVA</span><span>{{ mx(c.impuestos) }}</span></div>
          <div class="fila-dato"><strong>Total</strong><strong>{{ mx(c.total) }}</strong></div>
        </div>
      </div>
    }

    <!-- Cancelar -->
    @if (aCancelar(); as c) {
      <div class="modal-fondo" (click)="aCancelar.set(null)">
        <div class="modal modal-sm" (click)="$event.stopPropagation()">
          <div class="modal-titulo">
            <h3>Cancelar compra {{ c.folio }}</h3>
            <button class="btn-icono" (click)="aCancelar.set(null)">✕</button>
          </div>
          <p>Se retirarán del almacén las cantidades que entraron con esta compra ({{ mx(c.total) }}).</p>
          <label class="campo"><span>Motivo</span><textarea class="input" rows="3" [(ngModel)]="motivo"></textarea></label>
          <div class="modal-acciones">
            <button class="btn" (click)="aCancelar.set(null)">Volver</button>
            <button class="btn btn-peligro" [disabled]="!motivo.trim()" (click)="cancelar(c)">Cancelar compra</button>
          </div>
        </div>
      </div>
    }

    @if (scanner()) {
      <app-scanner (leido)="onEscaneo($event)" (cerrar)="scanner.set(false)" />
    }
  `,
})
export class ComprasComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private alertas = inject(AlertasService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private negocio = inject(NegocioService);

  readonly mx = dinero;
  readonly cant = cantidad;
  readonly fecha = fechaHora;
  readonly abrev = ABREV_UNIDAD;

  readonly vista = signal<'nueva' | 'historial'>('nueva');
  readonly proveedores = signal<Proveedor[]>([]);

  // nueva compra
  proveedorId: number | null = null;
  numeroFactura = '';
  fechaFactura = hoyISO();
  notas = '';
  incluyenIva = false;
  actualizarCosto = true;
  readonly texto = signal('');
  readonly resultados = signal<Producto[]>([]);
  readonly renglones = signal<RenglonCompra[]>([]);
  readonly guardando = signal(false);
  readonly scanner = signal(false);
  readonly tasaIva = computed(() => this.negocio.negocio()?.tasaIva ?? 0);
  readonly suma = computed(() => this.renglones().reduce((a, r) => a + this.importe(r), 0));

  // historial
  hDesde = hoyISO(-30);
  hHasta = hoyISO();
  hProveedor: number | null = null;
  hEstado: EstadoCompra | '' = '';
  hQ = '';
  motivo = '';
  readonly compras = signal<Compra[]>([]);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly detalle = signal<Compra | null>(null);
  readonly aCancelar = signal<Compra | null>(null);

  private timer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.negocio.cargar();
    this.api.proveedores().subscribe((l) => this.proveedores.set(l));
    // Desde el reporte "Por agotarse": /compras?reponer=1,2,3
    const reponer = this.route.snapshot.queryParamMap.get('reponer');
    if (reponer) this.precargar(reponer.split(',').map(Number).filter((n) => n > 0));
  }

  puedeRegistrar(): boolean {
    return (
      this.proveedorId !== null &&
      this.renglones().length > 0 &&
      this.renglones().every((r) => r.cantidad > 0 && r.costo >= 0)
    );
  }

  // ---------- captura ----------

  onTexto(v: string) {
    this.texto.set(v);
    if (this.timer) clearTimeout(this.timer);
    const q = v.trim();
    if (q.length < 2) {
      this.resultados.set([]);
      return;
    }
    this.timer = setTimeout(() => this.api.productos({ q, size: 10 }).subscribe((r) => this.resultados.set(r.content)), 300);
  }

  enter() {
    const q = this.texto().trim();
    if (q) this.buscarCodigo(q);
  }

  onEscaneo(codigo: string) {
    this.scanner.set(false);
    this.buscarCodigo(codigo.trim());
  }

  private buscarCodigo(q: string) {
    if (this.timer) clearTimeout(this.timer);
    this.api.productoPorCodigo(q).subscribe({
      next: (p) => this.agregar(p),
      error: (e: HttpErrorResponse) => {
        if (e.status !== 404) return this.toast.error(mensajeError(e));
        this.api.productos({ q, size: 10 }).subscribe((r) => {
          if (r.content.length === 1) this.agregar(r.content[0]);
          else if (r.content.length === 0) this.toast.error(`No se encontró "${q}"`);
          else this.resultados.set(r.content);
        });
      },
    });
  }

  agregar(p: Producto, cantidadInicial?: number) {
    this.renglones.update((l) => {
      const i = l.findIndex((r) => r.producto.id === p.id);
      if (i >= 0) {
        const c = [...l];
        c[i] = { ...c[i], cantidad: c[i].cantidad + (cantidadInicial ?? 1) };
        return c;
      }
      return [...l, { producto: p, cantidad: cantidadInicial ?? 1, costo: Number(p.precioCompra) || 0 }];
    });
    if (this.proveedorId === null && p.proveedorPrincipalId) this.proveedorId = p.proveedorPrincipalId;
    this.texto.set('');
    this.resultados.set([]);
  }

  actualizar(i: number, campo: 'cantidad' | 'costo', valor: number | string) {
    let n = Number(valor);
    if (!Number.isFinite(n) || n < 0) n = 0;
    this.renglones.update((l) => {
      const c = [...l];
      const r = c[i];
      if (campo === 'cantidad') n = r.producto.unidadMedida === 'PIEZA' ? Math.round(n) : Math.round(n * 1000) / 1000;
      c[i] = { ...r, [campo]: n };
      return c;
    });
  }

  quitar(i: number) {
    this.renglones.update((l) => l.filter((_, idx) => idx !== i));
  }

  importe(r: RenglonCompra): number {
    return Math.round(r.costo * r.cantidad * 100) / 100;
  }

  limpiar() {
    this.renglones.set([]);
    this.numeroFactura = '';
    this.notas = '';
    this.fechaFactura = hoyISO();
  }

  registrar() {
    if (!this.puedeRegistrar() || this.proveedorId === null) return;
    this.guardando.set(true);
    this.api
      .crearCompra({
        proveedorId: this.proveedorId,
        numeroFactura: this.numeroFactura.trim() || null,
        fechaFactura: this.fechaFactura || null,
        notas: this.notas.trim() || null,
        costosIncluyenIva: this.incluyenIva,
        actualizarCosto: this.actualizarCosto,
        items: this.renglones().map((r) => ({ productoId: r.producto.id, cantidad: r.cantidad, costoUnitario: r.costo })),
      })
      .subscribe({
        next: (c) => {
          this.guardando.set(false);
          this.toast.ok(`Compra ${c.folio} registrada. Existencias actualizadas.`);
          this.limpiar();
          this.detalle.set(c);
          this.alertas.refrescar();
        },
        error: (e) => {
          this.guardando.set(false);
          this.toast.error(mensajeError(e, 'No se pudo registrar la compra'));
        },
      });
  }

  private precargar(ids: number[]) {
    if (ids.length === 0) return;
    forkJoin(ids.map((id) => this.api.producto(id))).subscribe({
      next: (productos) => {
        for (const p of productos) {
          const falta = Math.max(p.stockMinimo * 2 - p.stock, p.unidadMedida === 'PIEZA' ? 1 : 0.001);
          this.agregar(p, p.unidadMedida === 'PIEZA' ? Math.ceil(falta) : Math.round(falta * 1000) / 1000);
        }
        this.toast.ok(`${productos.length} producto(s) por agotarse agregados. Revisa cantidades y costos.`);
        this.router.navigate([], { queryParams: {}, replaceUrl: true });
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  // ---------- historial ----------

  verHistorial() {
    this.vista.set('historial');
    this.buscar(0);
  }

  buscar(pagina: number) {
    this.api
      .compras({ desde: this.hDesde, hasta: this.hHasta, proveedorId: this.hProveedor, estado: this.hEstado, q: this.hQ, page: pagina, size: 25 })
      .subscribe({
        next: (r) => {
          this.compras.set(r.content);
          this.pagina.set(r.page);
          this.totalPaginas.set(r.totalPages);
        },
        error: (e) => this.toast.error(mensajeError(e)),
      });
  }

  verDetalle(id: number) {
    this.api.compra(id).subscribe({
      next: (c) => this.detalle.set(c),
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  abrirCancelar(c: Compra) {
    this.motivo = '';
    this.aCancelar.set(c);
  }

  cancelar(c: Compra) {
    this.api.cancelarCompra(c.id, this.motivo.trim()).subscribe({
      next: () => {
        this.toast.ok(`Compra ${c.folio} cancelada`);
        this.aCancelar.set(null);
        this.buscar(this.pagina());
        this.alertas.refrescar();
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  exportar() {
    descargarCsv(
      `compras_${this.hDesde}_${this.hHasta}`,
      ['Folio', 'Fecha', 'Proveedor', 'Factura', 'Subtotal', 'IVA', 'Total', 'Estado'],
      this.compras().map((c) => [c.folio, fechaHora(c.fecha), c.proveedorNombre, c.numeroFactura, c.subtotal, c.impuestos, c.total, c.estado]),
    );
  }
}
