import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AlertasService } from '../core/alertas.service';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { EstadoFisico, Movimiento, Producto, ProductoRequest, Proveedor, TipoProducto, UnidadMedida } from '../core/models';
import { ToastService } from '../core/toast.service';
import {
  ABREV_UNIDAD,
  ETIQUETA_MOVIMIENTO,
  ETIQUETA_TIPO,
  TIPOS_PRODUCTO,
  cantidad,
  dinero,
  fechaHora,
  mensajeError,
} from '../core/util';
import { Etiqueta, EtiquetasModalComponent } from '../shared/etiquetas-modal.component';
import { ScannerComponent } from '../shared/scanner.component';

type ModalStock = { producto: Producto; tipo: 'entrada' | 'ajuste' };

function formularioVacio(): ProductoRequest {
  return {
    codigoBarras: '',
    codigo: '',
    nombre: '',
    descripcion: '',
    categoria: '',
    tipo: 'CON_CODIGO_BARRAS',
    estadoFisico: 'SOLIDO',
    unidadMedida: 'PIEZA',
    precioCompra: null,
    precioVenta: null,
    stockInicial: 0,
    stockMinimo: 5,
    generarCodigo: true,
    formatoCodigo: 'EAN13',
    proveedorPrincipalId: null,
  };
}

@Component({
  selector: 'app-productos',
  imports: [FormsModule, ScannerComponent, EtiquetasModalComponent],
  template: `
    <div class="pagina-encabezado">
      <h2>Productos / Almacén</h2>
      <span class="espaciador"></span>
      @if (auth.esAdmin()) {
        <button class="btn btn-primario" (click)="nuevo()">＋ Nuevo producto</button>
      }
    </div>

    <div class="card filtros">
      <label class="campo campo-ancho">
        <span>Buscar</span>
        <input class="input" [(ngModel)]="q" (keydown.enter)="buscar(0)" placeholder="Nombre, código o categoría" />
      </label>
      <label class="campo">
        <span>Tipo</span>
        <select class="input" [(ngModel)]="filtroTipo" (ngModelChange)="buscar(0)">
          <option value="">Todos</option>
          @for (t of tipos; track t.valor) {
            <option [value]="t.valor">{{ t.etiqueta }}</option>
          }
        </select>
      </label>
      <label class="campo-check"><input type="checkbox" [(ngModel)]="soloBajo" (ngModelChange)="buscar(0)" /> Por agotarse</label>
      @if (auth.esAdmin()) {
        <label class="campo-check"><input type="checkbox" [(ngModel)]="inactivos" (ngModelChange)="buscar(0)" /> Incluir dados de baja</label>
      }
      <button class="btn" (click)="buscar(0)">Buscar</button>
    </div>

    <div class="card">
      <div class="tabla-scroll">
        <table class="tabla">
          <thead>
            <tr>
              <th>Código</th>
              <th>Producto</th>
              <th>Tipo</th>
              <th class="der">Precio</th>
              <th class="der">Existencia</th>
              <th class="der">Mínimo</th>
              @if (auth.esAdmin()) {
                <th></th>
              }
            </tr>
          </thead>
          <tbody>
            @for (p of productos(); track p.id) {
              <tr [class.fila-inactiva]="!p.activo">
                <td><code>{{ p.codigoBarras ?? '—' }}</code></td>
                <td>
                  <strong>{{ p.nombre }}</strong>
                  <div class="texto-suave"><small>{{ p.categoria ?? '' }} · {{ p.estadoFisico === 'SOLIDO' ? 'Sólido' : 'Líquido' }} {{ p.proveedorPrincipalNombre ? ' · ' + p.proveedorPrincipalNombre : '' }} </small></div>
                </td>
                <td><span class="badge">{{ etiquetaTipo[p.tipo] }}</span></td>
                <td class="der">{{ mx(p.precioVenta) }}/{{ abrev[p.unidadMedida] }}</td>
                <td class="der">
                  <span class="badge" [class.badge-rojo]="p.stock <= 0" [class.badge-ambar]="p.bajoStock && p.stock > 0" [class.badge-verde]="!p.bajoStock">
                    {{ cant(p.stock, p.unidadMedida) }}
                  </span>
                </td>
                <td class="der">{{ cant(p.stockMinimo, p.unidadMedida) }}</td>
                @if (auth.esAdmin()) {
                  <td class="acciones">
                    <button class="btn btn-sm" (click)="editar(p)" title="Editar">✏️</button>
                    <button class="btn btn-sm" (click)="abrirStock(p, 'entrada')" title="Entrada de mercancía">➕ Entrada</button>
                    <button class="btn btn-sm" (click)="abrirStock(p, 'ajuste')" title="Ajuste de inventario">⚖️</button>
                    <button class="btn btn-sm" (click)="verKardex(p)" title="Movimientos">📜</button>
                    @if (p.codigoBarras) {
                      <button class="btn btn-sm" (click)="etiquetar(p)" title="Imprimir etiqueta">🏷️</button>
                    }
                    @if (p.activo) {
                      <button class="btn btn-sm btn-peligro" (click)="baja(p)" title="Dar de baja">⛔</button>
                    } @else {
                      <button class="btn btn-sm" (click)="reactivar(p)">Reactivar</button>
                    }
                  </td>
                }
              </tr>
            } @empty {
              <tr><td colspan="7" class="vacio">No hay productos.</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (totalPaginas() > 1) {
        <div class="paginacion">
          <button class="btn btn-sm" [disabled]="pagina() === 0" (click)="buscar(pagina() - 1)">‹ Anterior</button>
          <span>Página {{ pagina() + 1 }} de {{ totalPaginas() }} · {{ totalElementos() }} productos</span>
          <button class="btn btn-sm" [disabled]="pagina() + 1 >= totalPaginas()" (click)="buscar(pagina() + 1)">Siguiente ›</button>
        </div>
      }
    </div>

    <!-- ============ Alta / edición ============ -->
    @if (formAbierto()) {
      <div class="modal-fondo" (click)="formAbierto.set(false)">
        <form class="modal modal-lg" (click)="$event.stopPropagation()" (ngSubmit)="guardar()">
          <div class="modal-titulo">
            <h3>{{ editandoId() ? 'Editar producto' : 'Nuevo producto' }}</h3>
            <button type="button" class="btn-icono" (click)="formAbierto.set(false)">✕</button>
          </div>

          <div class="campo">
            <span>Tipo de producto</span>
            <div class="opciones-tipo">
              @for (t of tipos; track t.valor) {
                <button type="button" class="opcion-tipo" [class.activo]="form.tipo === t.valor" (click)="cambiarTipo(t.valor)">
                  <strong>{{ t.etiqueta }}</strong>
                  <small>{{ t.ayuda }}</small>
                </button>
              }
            </div>
          </div>

          <div class="grid-4">
            <div class="campo">
              <span>Presentación</span>
              <div class="segmentado">
                <button type="button" [class.activo]="form.estadoFisico === 'SOLIDO'" (click)="cambiarEstado('SOLIDO')">🧱 Sólido</button>
                <button type="button" [class.activo]="form.estadoFisico === 'LIQUIDO'" (click)="cambiarEstado('LIQUIDO')">💧 Líquido</button>
              </div>
            </div>
          </div>

          <div class="grid-2">

          <label class="campo"><span>Codigo</span><input class="input" name="codigo" [(ngModel)]="form.codigo" required maxlength="30" /></label>

            <label class="campo">
              <span>Se vende por</span>
              <select class="input" name="unidad" [(ngModel)]="form.unidadMedida" [disabled]="form.tipo !== 'SIN_CODIGO'">
                @for (u of unidadesPermitidas(); track u) {
                  <option [value]="u">{{ nombreUnidad[u] }}</option>
                }
              </select>
            </label>          

          </div>

          <div class="campo">
            <span>Código de barras {{ form.tipo === 'CON_CODIGO_BARRAS' ? '(obligatorio)' : '(opcional)' }}</span>
            <div class="buscador">
              <input class="input" name="codigo" [(ngModel)]="form.codigoBarras" placeholder="Escanea o escribe el código" [required]="form.tipo === 'CON_CODIGO_BARRAS'" />
              <button type="button" class="btn" (click)="scanner.set(true)">📷</button>
            </div>
            @if (form.tipo !== 'CON_CODIGO_BARRAS' && !form.codigoBarras) {
              <div class="fila-check">
                <label class="campo-check"><input type="checkbox" name="gen" [(ngModel)]="form.generarCodigo" /> Generar código interno automáticamente</label>
                @if (form.generarCodigo) {
                  <select class="input input-sm" name="fmt" [(ngModel)]="form.formatoCodigo">
                    <option value="EAN13">EAN-13</option>
                    <option value="CODE128">CODE 128</option>
                  </select>
                }
              </div>
            }
          </div>

          <div class="grid-2">
            <label class="campo"><span>Nombre</span><input class="input" name="nombre" [(ngModel)]="form.nombre" required maxlength="150" /></label>
            <label class="campo"><span>Categoría</span><input class="input" name="categoria" [(ngModel)]="form.categoria" maxlength="80" placeholder="Abarrotes, Lácteos…" /></label>
          </div>
          <label class="campo">
            <span>Proveedor principal (opcional)</span>
            <select class="input" name="prov" [(ngModel)]="form.proveedorPrincipalId">
              <option [ngValue]="null">— Ninguno —</option>
              @for (pr of proveedores(); track pr.id) {
                <option [ngValue]="pr.id">{{ pr.nombre }}</option>
              }
            </select>
          </label>          
          <label class="campo"><span>Descripción</span><input class="input" name="descripcion" [(ngModel)]="form.descripcion" maxlength="500" /></label>

          <div class="grid-2">
            <label class="campo">
              <span>Precio de compra (por {{ nombreUnidad[form.unidadMedida].toLowerCase() }})</span>
              <input class="input" type="number" min="0" step="0.01" name="pc" [(ngModel)]="form.precioCompra" />
            </label>
            <label class="campo">
              <span>Precio de venta (por {{ nombreUnidad[form.unidadMedida].toLowerCase() }})</span>
              <input class="input" type="number" min="0.01" step="0.01" name="pv" [(ngModel)]="form.precioVenta" required />
            </label>
          </div>
          <div class="grid-2">
            @if (!editandoId()) {
              <label class="campo">
                <span>Existencia inicial ({{ abrev[form.unidadMedida] }})</span>
                <input class="input" type="number" min="0" [step]="form.unidadMedida === 'PIEZA' ? 1 : 0.001" name="si" [(ngModel)]="form.stockInicial" />
              </label>
            }
            <label class="campo">
              <span>Stock mínimo para alerta ({{ abrev[form.unidadMedida] }})</span>
              <input class="input" type="number" min="0" [step]="form.unidadMedida === 'PIEZA' ? 1 : 0.001" name="sm" [(ngModel)]="form.stockMinimo" />
            </label>
          </div>

          <div class="modal-acciones">
            <button type="button" class="btn" (click)="formAbierto.set(false)">Cancelar</button>
            <button class="btn btn-primario" type="submit" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar' }}</button>
          </div>
        </form>
      </div>
    }

    <!-- ============ Entrada / ajuste ============ -->
    @if (modalStock(); as m) {
      <div class="modal-fondo" (click)="modalStock.set(null)">
        <form class="modal modal-sm" (click)="$event.stopPropagation()" (ngSubmit)="guardarStock(m)">
          <div class="modal-titulo">
            <h3>{{ m.tipo === 'entrada' ? 'Entrada de mercancía' : 'Ajuste de inventario' }}</h3>
            <button type="button" class="btn-icono" (click)="modalStock.set(null)">✕</button>
          </div>
          <p><strong>{{ m.producto.nombre }}</strong><br />Existencia actual: {{ cant(m.producto.stock, m.producto.unidadMedida) }}</p>
          <label class="campo">
            <span>{{ m.tipo === 'entrada' ? 'Cantidad que entra' : 'Existencia real contada' }} ({{ abrev[m.producto.unidadMedida] }})</span>
            <input class="input input-grande" type="number" min="0" [step]="m.producto.unidadMedida === 'PIEZA' ? 1 : 0.001" name="cant" [(ngModel)]="cantidadStock" required />
          </label>
          <label class="campo">
            <span>Nota {{ m.tipo === 'ajuste' ? '(obligatoria)' : '' }}</span>
            <input class="input" name="nota" [(ngModel)]="notaStock" [placeholder]="m.tipo === 'entrada' ? 'Proveedor, factura…' : 'Merma, conteo físico…'" />
          </label>
          <div class="modal-acciones">
            <button type="button" class="btn" (click)="modalStock.set(null)">Cancelar</button>
            <button class="btn btn-primario" type="submit">Guardar</button>
          </div>
        </form>
      </div>
    }

    <!-- ============ Kardex ============ -->
    @if (kardex(); as k) {
      <div class="modal-fondo" (click)="kardex.set(null)">
        <div class="modal modal-lg" (click)="$event.stopPropagation()">
          <div class="modal-titulo">
            <h3>Movimientos: {{ k.producto.nombre }}</h3>
            <button class="btn-icono" (click)="kardex.set(null)">✕</button>
          </div>
          <div class="tabla-scroll">
            <table class="tabla">
              <thead>
                <tr><th>Fecha</th><th>Tipo</th><th class="der">Cantidad</th><th class="der">Antes</th><th class="der">Después</th><th>Ref.</th><th>Usuario</th></tr>
              </thead>
              <tbody>
                @for (m of k.movimientos; track m.id) {
                  <tr>
                    <td>{{ fecha(m.fecha) }}</td>
                    <td>{{ etiquetaMov[m.tipo] }}</td>
                    <td class="der" [class.texto-error]="m.cantidad < 0">{{ m.cantidad > 0 ? '+' : '' }}{{ cant(m.cantidad) }}</td>
                    <td class="der">{{ cant(m.stockAnterior) }}</td>
                    <td class="der">{{ cant(m.stockNuevo) }}</td>
                    <td>{{ m.referencia ?? m.nota ?? '' }}</td>
                    <td>{{ m.usuario }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="vacio">Sin movimientos.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }

    @if (scanner()) {
      <app-scanner (leido)="form.codigoBarras = $event; scanner.set(false)" (cerrar)="scanner.set(false)" />
    }
    @if (etiquetas(); as e) {
      <app-etiquetas-modal [etiquetas]="e" (cerrar)="etiquetas.set(null)" />
    }
  `,
})
export class ProductosComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private alertas = inject(AlertasService);
  private route = inject(ActivatedRoute);
  protected auth = inject(AuthService);

  readonly tipos = TIPOS_PRODUCTO;
  readonly etiquetaTipo = ETIQUETA_TIPO;
  readonly etiquetaMov = ETIQUETA_MOVIMIENTO;
  readonly abrev = ABREV_UNIDAD;
  readonly nombreUnidad: Record<UnidadMedida, string> = { PIEZA: 'Pieza', KILOGRAMO: 'Kilogramo', LITRO: 'Litro' };
  readonly mx = dinero;
  readonly cant = cantidad;
  readonly fecha = fechaHora;

  q = '';
  filtroTipo: TipoProducto | '' = '';
  soloBajo = false;
  inactivos = false;

  readonly productos = signal<Producto[]>([]);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly totalElementos = signal(0);

  readonly formAbierto = signal(false);
  readonly editandoId = signal<number | null>(null);
  readonly guardando = signal(false);
  form: ProductoRequest = formularioVacio();

  readonly modalStock = signal<ModalStock | null>(null);
  cantidadStock: number | null = null;
  notaStock = '';

  readonly kardex = signal<{ producto: Producto; movimientos: Movimiento[] } | null>(null);
  readonly scanner = signal(false);
  readonly etiquetas = signal<Etiqueta[] | null>(null);
  readonly proveedores = signal<Proveedor[]>([]);

  ngOnInit(): void {
    this.soloBajo = this.route.snapshot.queryParamMap.get('bajoStock') === 'true';
    this.buscar(0);
    if (this.auth.esAdmin()) this.api.proveedores().subscribe((l) => this.proveedores.set(l));
  }

  buscar(pagina: number) {
    this.api
      .productos({ q: this.q, tipo: this.filtroTipo, bajoStock: this.soloBajo, incluirInactivos: this.inactivos, page: pagina, size: 10 })
      .subscribe({
        next: (r) => {
          this.productos.set(r.content);
          this.pagina.set(r.page);
          this.totalPaginas.set(r.totalPages);
          this.totalElementos.set(r.totalElements);
        },
        error: (e) => this.toast.error(mensajeError(e)),
      });
  }

  // ---------- formulario ----------

  unidadesPermitidas(): UnidadMedida[] {
    const granel: UnidadMedida = this.form.estadoFisico === 'SOLIDO' ? 'KILOGRAMO' : 'LITRO';
    switch (this.form.tipo) {
      case 'CON_CODIGO_BARRAS':
        return ['PIEZA'];
      case 'A_GRANEL':
        return [granel];
      case 'SIN_CODIGO':
        return ['PIEZA', granel];
    }
  }

  cambiarTipo(t: TipoProducto) {
    this.form.tipo = t;
    this.ajustarUnidad();
  }

  cambiarEstado(e: EstadoFisico) {
    this.form.estadoFisico = e;
    this.ajustarUnidad();
  }

  private ajustarUnidad() {
    const permitidas = this.unidadesPermitidas();
    if (!permitidas.includes(this.form.unidadMedida)) this.form.unidadMedida = permitidas[0];
  }

  nuevo() {
    this.form = formularioVacio();
    this.editandoId.set(null);
    this.formAbierto.set(true);
  }

  editar(p: Producto) {
    this.form = {
      codigoBarras: p.codigoBarras ?? '',
      codigo: p.codigo ?? '',
      nombre: p.nombre,
      descripcion: p.descripcion ?? '',
      categoria: p.categoria ?? '',
      tipo: p.tipo,
      estadoFisico: p.estadoFisico,
      unidadMedida: p.unidadMedida,
      precioCompra: p.precioCompra,
      precioVenta: p.precioVenta,
      stockInicial: null,
      stockMinimo: p.stockMinimo,
      generarCodigo: false,
      formatoCodigo: 'EAN13',
      proveedorPrincipalId: p.proveedorPrincipalId,
    };
    this.editandoId.set(p.id);
    this.formAbierto.set(true);
  }

  guardar() {
    const body: ProductoRequest = {
      ...this.form,
      codigoBarras: this.form.codigoBarras?.trim() || null,
      generarCodigo: this.form.tipo !== 'CON_CODIGO_BARRAS' && !this.form.codigoBarras?.trim() && this.form.generarCodigo,
    };
    if (!body.nombre?.trim() || !body.precioVenta) {
      this.toast.error('Nombre y precio de venta son obligatorios');
      return;
    }
    if (body.tipo === 'CON_CODIGO_BARRAS' && !body.codigoBarras) {
      this.toast.error('Escanea o escribe el código de barras del producto');
      return;
    }
    this.guardando.set(true);
    const id = this.editandoId();
    const peticion = id ? this.api.actualizarProducto(id, body) : this.api.crearProducto(body);
    peticion.subscribe({
      next: (p) => {
        this.guardando.set(false);
        this.formAbierto.set(false);
        this.toast.ok(id ? 'Producto actualizado' : `Producto creado${p.codigoBarras ? ' con código ' + p.codigoBarras : ''}`);
        this.buscar(this.pagina());
        this.alertas.refrescar();
        if (!id && body.generarCodigo && p.codigoBarras) this.etiquetar(p);
      },
      error: (e) => {
        this.guardando.set(false);
        this.toast.error(mensajeError(e));
      },
    });
  }

  baja(p: Producto) {
    if (!confirm(`¿Dar de baja "${p.nombre}"? Ya no aparecerá en ventas (el historial se conserva).`)) return;
    this.api.desactivarProducto(p.id).subscribe({
      next: () => {
        this.toast.ok('Producto dado de baja');
        this.buscar(this.pagina());
        this.alertas.refrescar();
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  reactivar(p: Producto) {
    this.api.activarProducto(p.id).subscribe({
      next: () => {
        this.toast.ok('Producto reactivado');
        this.buscar(this.pagina());
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  // ---------- stock ----------

  abrirStock(p: Producto, tipo: 'entrada' | 'ajuste') {
    this.cantidadStock = tipo === 'ajuste' ? p.stock : null;
    this.notaStock = '';
    this.modalStock.set({ producto: p, tipo });
  }

  guardarStock(m: ModalStock) {
    const c = Number(this.cantidadStock);
    if (!Number.isFinite(c) || c < 0 || (m.tipo === 'entrada' && c <= 0)) {
      this.toast.error('Cantidad inválida');
      return;
    }
    if (m.tipo === 'ajuste' && !this.notaStock.trim()) {
      this.toast.error('Indica el motivo del ajuste');
      return;
    }
    const peticion =
      m.tipo === 'entrada'
        ? this.api.entradaStock(m.producto.id, c, this.notaStock)
        : this.api.ajusteStock(m.producto.id, c, this.notaStock);
    peticion.subscribe({
      next: (p) => {
        this.toast.ok(`Existencia de ${p.nombre}: ${cantidad(p.stock, p.unidadMedida)}`);
        this.modalStock.set(null);
        this.buscar(this.pagina());
        this.alertas.refrescar();
      },
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  verKardex(p: Producto) {
    this.api.movimientosProducto(p.id).subscribe({
      next: (r) => this.kardex.set({ producto: p, movimientos: r.content }),
      error: (e) => this.toast.error(mensajeError(e)),
    });
  }

  etiquetar(p: Producto) {
    if (!p.codigoBarras) return;
    this.etiquetas.set([
      {
        codigo: p.codigoBarras,
        formato: /^\d{13}$/.test(p.codigoBarras) ? 'EAN13' : 'CODE128',
        nombre: p.nombre,
        precio: p.precioVenta,
      },
    ]);
  }
}
