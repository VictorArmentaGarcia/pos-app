import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Movimiento, Producto, ProductoVendido, ReporteInventario, ResumenCompras, ResumenVentas } from '../core/models';
import { ToastService } from '../core/toast.service';
import {
  ABREV_UNIDAD,
  ETIQUETA_METODO,
  ETIQUETA_MOVIMIENTO,
  ETIQUETA_TIPO,
  cantidad,
  descargarCsv,
  dinero,
  fechaHora,
  hoyISO,
  mensajeError,
} from '../core/util';

type Tab = 'ventas' | 'compras' | 'productos' | 'almacen' | 'agotarse' | 'movimientos';

@Component({
  selector: 'app-reportes',
  imports: [FormsModule],
  template: `
    <div class="pagina-encabezado">
      <h2>Reportes</h2>
    </div>

    <div class="tabs">
      @for (t of tabs; track t.id) {
        <button [class.activo]="tab() === t.id" (click)="cambiarTab(t.id)">{{ t.texto }}</button>
      }
    </div>

    @if (usaFechas()) {
      <div class="card filtros">
        <label class="campo"><span>Desde</span><input class="input" type="date" [(ngModel)]="desde" /></label>
        <label class="campo"><span>Hasta</span><input class="input" type="date" [(ngModel)]="hasta" /></label>
        <div class="chips">
          <button class="chip" (click)="rango(0)">Hoy</button>
          <button class="chip" (click)="rango(6)">7 días</button>
          <button class="chip" (click)="rango(29)">30 días</button>
          <button class="chip" (click)="mesActual()">Este mes</button>
        </div>
        <button class="btn btn-primario" (click)="cargar()">Consultar</button>
      </div>
    }

    <!-- ================= VENTAS ================= -->
    @if (tab() === 'ventas' && ventas(); as r) {
      <div class="kpis">
        <div class="kpi"><small>Total vendido</small><strong>{{ mx(r.totalVendido) }}</strong></div>
        <div class="kpi"><small>Número de ventas</small><strong>{{ r.numeroVentas }}</strong></div>
        <div class="kpi"><small>Ticket promedio</small><strong>{{ mx(r.ticketPromedio) }}</strong></div>
        <div class="kpi"><small>Canceladas</small><strong>{{ r.ventasCanceladas }}</strong></div>
      </div>

      <div class="card">
        <div class="card-titulo">Ventas por día</div>
        @if (r.porDia.length === 0) {
          <p class="vacio">Sin ventas en el periodo.</p>
        } @else {
          <div class="grafica-barras" role="img" aria-label="Total vendido por día">
            @for (d of r.porDia; track d.dia) {
              <div class="barra-col" [title]="d.dia + ': ' + mx(d.total) + ' (' + d.numeroVentas + ' ventas)'">
                <span class="barra-valor">{{ mxCorto(d.total) }}</span>
                <div class="barra" [style.height.%]="(d.total / maxDia()) * 100"></div>
                <span class="barra-etiqueta">{{ d.dia.substring(5) }}</span>
              </div>
            }
          </div>
        }
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-titulo">Por vendedor</div>
          <table class="tabla">
            <thead><tr><th>Vendedor</th><th class="der">Ventas</th><th class="der">Total</th></tr></thead>
            <tbody>
              @for (v of r.porVendedor; track v.vendedorId) {
                <tr><td>{{ v.vendedor }}</td><td class="der">{{ v.numeroVentas }}</td><td class="der">{{ mx(v.total) }}</td></tr>
              } @empty {
                <tr><td colspan="3" class="vacio">—</td></tr>
              }
            </tbody>
          </table>
        </div>
        <div class="card">
          <div class="card-titulo">Por método de pago</div>
          <table class="tabla">
            <thead><tr><th>Método</th><th class="der">Ventas</th><th class="der">Total</th></tr></thead>
            <tbody>
              @for (m of r.porMetodoPago; track m.metodoPago) {
                <tr><td>{{ metodo[m.metodoPago] }}</td><td class="der">{{ m.numeroVentas }}</td><td class="der">{{ mx(m.total) }}</td></tr>
              } @empty {
                <tr><td colspan="3" class="vacio">—</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      <button class="btn" (click)="exportarVentas(r)">⬇️ Exportar CSV</button>
    }

    <!-- ================= COMPRAS ================= -->
    @if (tab() === 'compras' && comprasRes(); as r) {
      <div class="kpis">
        <div class="kpi"><small>Total comprado</small><strong>{{ mx(r.totalComprado) }}</strong></div>
        <div class="kpi"><small>Número de compras</small><strong>{{ r.numeroCompras }}</strong></div>
        <div class="kpi"><small>Proveedores</small><strong>{{ r.porProveedor.length }}</strong></div>
        <div class="kpi"><small>Productos distintos</small><strong>{{ r.productos.length }}</strong></div>
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-titulo">Por proveedor</div>
          <table class="tabla">
            <thead><tr><th>Proveedor</th><th class="der">Compras</th><th class="der">Total</th></tr></thead>
            <tbody>
              @for (p of r.porProveedor; track p.proveedorId) {
                <tr><td>{{ p.proveedor }}</td><td class="der">{{ p.numeroCompras }}</td><td class="der">{{ mx(p.total) }}</td></tr>
              } @empty {
                <tr><td colspan="3" class="vacio">Sin compras en el periodo.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <div class="card">
          <div class="card-titulo">Productos comprados</div>
          <div class="tabla-scroll">
            <table class="tabla">
              <thead><tr><th>Producto</th><th class="der">Cantidad</th><th class="der">Importe</th></tr></thead>
              <tbody>
                @for (p of r.productos; track p.productoId) {
                  <tr><td>{{ p.nombre }}</td><td class="der">{{ cant(p.cantidad, p.unidadMedida) }}</td><td class="der">{{ mx(p.importe) }}</td></tr>
                } @empty {
                  <tr><td colspan="3" class="vacio">—</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <button class="btn" (click)="exportarCompras(r)">⬇️ Exportar CSV</button>
    } 
    

    <!-- ================= PRODUCTOS VENDIDOS ================= -->
    @if (tab() === 'productos') {
      <div class="card">
        <div class="pagina-encabezado">
          <div class="card-titulo">Productos más vendidos</div>
          <span class="espaciador"></span>
          <button class="btn btn-sm" (click)="exportarProductos()" [disabled]="vendidos().length === 0">⬇️ CSV</button>
        </div>
        <div class="tabla-scroll">
          <table class="tabla">
            <thead><tr><th>#</th><th>Producto</th><th class="der">Cantidad</th><th class="der">Importe</th></tr></thead>
            <tbody>
              @for (p of vendidos(); track p.productoId; let i = $index) {
                <tr><td>{{ i + 1 }}</td><td>{{ p.nombre }}</td><td class="der">{{ cant(p.cantidad, p.unidadMedida) }}</td><td class="der">{{ mx(p.importe) }}</td></tr>
              } @empty {
                <tr><td colspan="4" class="vacio">Sin ventas en el periodo.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    <!-- ================= ALMACÉN ================= -->
    @if (tab() === 'almacen' && inventario(); as inv) {
      <div class="kpis">
        <div class="kpi"><small>Productos activos</small><strong>{{ inv.totalProductos }}</strong></div>
        <div class="kpi"><small>Valor a costo</small><strong>{{ mx(inv.valorCosto) }}</strong></div>
        <div class="kpi"><small>Valor a precio de venta</small><strong>{{ mx(inv.valorVenta) }}</strong></div>
        <div class="kpi kpi-alerta"><small>Por agotarse / agotados</small><strong>{{ inv.productosBajoStock }} / {{ inv.productosAgotados }}</strong></div>
      </div>
      <div class="card">
        <div class="pagina-encabezado">
          <div class="card-titulo">Existencias</div>
          <span class="espaciador"></span>
          <button class="btn btn-sm" (click)="exportarInventario(inv.productos, 'almacen')">⬇️ CSV</button>
        </div>
        <div class="tabla-scroll">
          <table class="tabla">
            <thead><tr><th>Código</th><th>Producto</th><th>Tipo</th><th class="der">Existencia</th><th class="der">Mínimo</th><th class="der">Costo</th><th class="der">Valor costo</th></tr></thead>
            <tbody>
              @for (p of inv.productos; track p.id) {
                <tr [class.fila-alerta]="p.bajoStock">
                  <td><code>{{ p.codigoBarras ?? '—' }}</code></td>
                  <td>{{ p.codigo ?? '-' }}</td>
                  <td>{{ p.nombre }}</td>
                  <td>{{ etiquetaTipo[p.tipo] }}</td>
                  <td class="der">{{ cant(p.stock, p.unidadMedida) }}</td>
                  <td class="der">{{ cant(p.stockMinimo, p.unidadMedida) }}</td>
                  <td class="der">{{ mx(p.precioCompra) }}</td>
                  <td class="der">{{ mx(p.precioCompra * (p.stock > 0 ? p.stock : 0)) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    <!-- ================= POR AGOTARSE ================= -->
    @if (tab() === 'agotarse') {
      <div class="card">
        <div class="pagina-encabezado">
          <div class="card-titulo">Productos por agotarse ({{ agotarse().length }})</div>
          <span class="espaciador"></span>
          <button class="btn btn-sm" (click)="exportarInventario(agotarse(), 'por_agotarse')" [disabled]="agotarse().length === 0">⬇️ CSV</button>
          <button class="btn btn-sm btn-primario" (click)="crearCompra()" [disabled]="marcados().size === 0">🛍️ Crear compra ({{ marcados().size }})</button>
        </div>
        <p class="texto-suave">Productos cuya existencia es igual o menor a su stock mínimo. Sugerencia de compra = (mínimo × 2) − existencia.</p>
        <div class="tabla-scroll">
          <table class="tabla">
            <thead><tr><th></th><th>Producto</th><th>Código</th><th>Proveedor</th><th class="der">Existencia</th><th class="der">Mínimo</th><th class="der">Sugerido comprar</th><th>Estado</th></tr></thead>          
            <tbody>
              @for (p of agotarse(); track p.id) {
                <tr>
                  <td><input type="checkbox" [checked]="marcados().has(p.id)" (change)="marcar(p.id)" /></td>
                  <td><strong>{{ p.nombre }}</strong></td>
                  <td><code>{{ p.codigoBarras ?? '—' }}</code></td>
                  <td>{{ p.codigo ?? '—' }}</td>
                  <td>{{ p.proveedorPrincipalNombre ?? '—' }}</td>
                  <td class="der">{{ cant(p.stock, p.unidadMedida) }}</td>
                  <td class="der">{{ cant(p.stockMinimo, p.unidadMedida) }}</td>
                  <td class="der">{{ cant(sugerido(p), p.unidadMedida) }}</td>
                  <td>
                    @if (p.stock <= 0) { <span class="badge badge-rojo">⛔ Agotado</span> }
                    @else { <span class="badge badge-ambar">⚠️ Bajo</span> }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" class="vacio">Ningún producto por agotarse ✅</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    <!-- ================= MOVIMIENTOS ================= -->
    @if (tab() === 'movimientos') {
      <div class="card">
        <div class="pagina-encabezado">
          <div class="card-titulo">Movimientos de almacén</div>
          <span class="espaciador"></span>
          <button class="btn btn-sm" (click)="exportarMovimientos()" [disabled]="movimientos().length === 0">⬇️ CSV</button>
        </div>
        <div class="tabla-scroll">
          <table class="tabla">
            <thead><tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th class="der">Cantidad</th><th class="der">Existencia</th><th>Referencia</th><th>Usuario</th></tr></thead>
            <tbody>
              @for (m of movimientos(); track m.id) {
                <tr>
                  <td>{{ fecha(m.fecha) }}</td>
                  <td>{{ m.productoNombre }}</td>
                  <td>{{ etiquetaMov[m.tipo] }}</td>
                  <td class="der" [class.texto-error]="m.cantidad < 0">{{ m.cantidad > 0 ? '+' : '' }}{{ cant(m.cantidad, m.unidadMedida) }}</td>
                  <td class="der">{{ cant(m.stockNuevo, m.unidadMedida) }}</td>
                  <td>{{ m.referencia ?? m.nota ?? '' }}</td>
                  <td>{{ m.usuario }}</td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="vacio">Sin movimientos en el periodo.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
})
export class ReportesComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly mx = dinero;
  readonly cant = cantidad;
  readonly fecha = fechaHora;
  readonly metodo = ETIQUETA_METODO;
  readonly etiquetaTipo = ETIQUETA_TIPO;
  readonly etiquetaMov = ETIQUETA_MOVIMIENTO;
  readonly abrev = ABREV_UNIDAD;

  readonly tabs: { id: Tab; texto: string }[] = [
    { id: 'ventas', texto: '💰 Ventas' },
    { id: 'compras', texto: '🛍️ Compras' },    
    { id: 'productos', texto: '🏆 Productos vendidos' },
    { id: 'almacen', texto: '📦 Almacén' },
    { id: 'agotarse', texto: '⚠️ Por agotarse' },
    { id: 'movimientos', texto: '📜 Movimientos' },
  ];

  desde = hoyISO(-6);
  hasta = hoyISO();

  readonly tab = signal<Tab>('ventas');
  readonly ventas = signal<ResumenVentas | null>(null);
  readonly vendidos = signal<ProductoVendido[]>([]);
  readonly inventario = signal<ReporteInventario | null>(null);
  readonly agotarse = signal<Producto[]>([]);
  readonly movimientos = signal<Movimiento[]>([]);
  readonly comprasRes = signal<ResumenCompras | null>(null);
  readonly marcados = signal<Set<number>>(new Set());

  readonly usaFechas = computed(() => ['ventas', 'compras', 'productos', 'movimientos'].includes(this.tab()));
  readonly maxDia = computed(() => Math.max(1, ...(this.ventas()?.porDia.map((d) => d.total) ?? [1])));

  ngOnInit(): void {
    const t = this.route.snapshot.queryParamMap.get('tab') as Tab | null;
    if (t && this.tabs.some((x) => x.id === t)) this.tab.set(t);
    this.cargar();
  }

  cambiarTab(t: Tab) {
    this.tab.set(t);
    this.router.navigate([], { queryParams: { tab: t }, replaceUrl: true });
    this.cargar();
  }

  rango(dias: number) {
    this.desde = hoyISO(-dias);
    this.hasta = hoyISO();
    this.cargar();
  }

  mesActual() {
    const hoy = new Date();
    this.desde = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-01`;
    this.hasta = hoyISO();
    this.cargar();
  }

  cargar() {
    const err = (e: unknown) => this.toast.error(mensajeError(e));
    switch (this.tab()) {
      case 'ventas':
        this.api.reporteVentas(this.desde, this.hasta).subscribe({ next: (r) => this.ventas.set(r), error: err });
        break;
      case 'compras':
        this.api.reporteCompras(this.desde, this.hasta).subscribe({ next: (r) => this.comprasRes.set(r), error: err });
        break;        
      case 'productos':
        this.api.reporteProductosVendidos(this.desde, this.hasta).subscribe({ next: (r) => this.vendidos.set(r), error: err });
        break;
      case 'almacen':
        this.api.reporteInventario().subscribe({ next: (r) => this.inventario.set(r), error: err });
        break;
      case 'agotarse':
        this.api.alertasStock().subscribe({
          next: (r) => {
            this.agotarse.set(r.productos);
            this.marcados.set(new Set(r.productos.map((p) => p.id)));
          },
          error: err,
        });
        break;
      case 'movimientos':
        this.api.reporteMovimientos(this.desde, this.hasta).subscribe({ next: (r) => this.movimientos.set(r.content), error: err });
        break;
    }
  }

  marcar(id: number) {
    this.marcados.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  /** Abre Compras con los productos marcados precargados (cantidad sugerida). */
  crearCompra() {
    const ids = [...this.marcados()];
    if (ids.length === 0) return;
    this.router.navigate(['/compras'], { queryParams: { reponer: ids.join(',') } });
  }

  exportarCompras(r: ResumenCompras) {
    descargarCsv(
      `reporte_compras_${this.desde}_${this.hasta}`,
      ['Proveedor', 'Número de compras', 'Total'],
      r.porProveedor.map((p) => [p.proveedor, p.numeroCompras, p.total]),
    );
  }

  mxCorto(n: number): string {
    return n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${Math.round(n)}`;
  }

  sugerido(p: Producto): number {
    const s = Math.max(p.stockMinimo * 2 - p.stock, 0);
    return p.unidadMedida === 'PIEZA' ? Math.ceil(s) : Math.round(s * 1000) / 1000;
  }

  // ---------- exportaciones CSV ----------

  exportarVentas(r: ResumenVentas) {
    descargarCsv(
      `reporte_ventas_${this.desde}_${this.hasta}`,
      ['Día', 'Número de ventas', 'Total'],
      r.porDia.map((d) => [d.dia, d.numeroVentas, d.total]),
    );
  }

  exportarProductos() {
    descargarCsv(
      `productos_vendidos_${this.desde}_${this.hasta}`,
      ['Producto', 'Cantidad', 'Unidad', 'Importe'],
      this.vendidos().map((p) => [p.nombre, p.cantidad, ABREV_UNIDAD[p.unidadMedida], p.importe]),
    );
  }

  exportarInventario(lista: Producto[], nombre: string) {
    descargarCsv(
      `${nombre}_${hoyISO()}`,
      ['Código', 'Producto', 'Tipo', 'Proveedor', 'Unidad', 'Existencia', 'Mínimo', 'Precio compra', 'Precio venta', 'Sugerido comprar'],
      lista.map((p) => [
        p.codigoBarras,
        p.nombre,
        ETIQUETA_TIPO[p.tipo],
        p.proveedorPrincipalNombre,
        ABREV_UNIDAD[p.unidadMedida],
        p.stock,
        p.stockMinimo,
        p.precioCompra,
        p.precioVenta,
        this.sugerido(p),
      ]),
    );
  }


  exportarMovimientos() {
    descargarCsv(
      `movimientos_${this.desde}_${this.hasta}`,
      ['Fecha', 'Producto', 'Tipo', 'Cantidad', 'Existencia anterior', 'Existencia nueva', 'Referencia', 'Nota', 'Usuario'],
      this.movimientos().map((m) => [
        fechaHora(m.fecha),
        m.productoNombre,
        ETIQUETA_MOVIMIENTO[m.tipo],
        m.cantidad,
        m.stockAnterior,
        m.stockNuevo,
        m.referencia,
        m.nota,
        m.usuario,
      ]),
    );
  }
}
