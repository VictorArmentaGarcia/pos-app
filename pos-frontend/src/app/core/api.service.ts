import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import {
  AlertaStock,
  CodigoBarras,
  FormatoCodigo,
  Movimiento,
  Negocio,
  Page,
  Producto,
  ProductoRequest,
  ProductoVendido,
  ReporteInventario,
  ResumenVentas,
  TipoProducto,
  Usuario,
  UsuarioRequest,
  Venta,
  VentaRequest,
  EstadoVenta,
  Compra,
  CompraRequest,
  EstadoCompra,
  Proveedor,
  ProveedorRequest,
  ResumenCompras,
} from './models';

/** Convierte un objeto en HttpParams ignorando valores vacíos. */
function params(obj: Record<string, string | number | boolean | null | undefined>): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
  }
  return p;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private api = environment.apiUrl;

  // ---------- Productos ----------
  productos(f: {
    q?: string;
    tipo?: TipoProducto | '';
    bajoStock?: boolean;
    incluirInactivos?: boolean;
    page?: number;
    size?: number;
  }) {
    return this.http.get<Page<Producto>>(`${this.api}/productos`, { params: params(f) });
  }
  producto(id: number) {
    return this.http.get<Producto>(`${this.api}/productos/${id}`);
  }
  productoPorCodigo(codigo: string) {
    return this.http.get<Producto>(`${this.api}/productos/codigo/${encodeURIComponent(codigo)}`);
  }
  crearProducto(p: ProductoRequest) {
    return this.http.post<Producto>(`${this.api}/productos`, p);
  }
  actualizarProducto(id: number, p: ProductoRequest) {
    return this.http.put<Producto>(`${this.api}/productos/${id}`, p);
  }
  desactivarProducto(id: number) {
    return this.http.delete<void>(`${this.api}/productos/${id}`);
  }
  activarProducto(id: number) {
    return this.http.patch<void>(`${this.api}/productos/${id}/activar`, {});
  }
  entradaStock(id: number, cantidad: number, nota: string) {
    return this.http.post<Producto>(`${this.api}/productos/${id}/entrada`, { cantidad, nota });
  }
  ajusteStock(id: number, nuevoStock: number, nota: string) {
    return this.http.post<Producto>(`${this.api}/productos/${id}/ajuste`, { nuevoStock, nota });
  }
  movimientosProducto(id: number) {
    return this.http.get<Page<Movimiento>>(`${this.api}/productos/${id}/movimientos`);
  }
  alertasStock() {
    return this.http.get<AlertaStock>(`${this.api}/productos/alertas`);
  }

  // ---------- Códigos de barras ----------
  codigos(f: { q?: string; soloLibres?: boolean; page?: number; size?: number }) {
    return this.http.get<Page<CodigoBarras>>(`${this.api}/codigos`, { params: params(f) });
  }
  generarCodigos(formato: FormatoCodigo, cantidad: number, productoId: number | null) {
    return this.http.post<CodigoBarras[]>(`${this.api}/codigos/generar`, { formato, cantidad, productoId });
  }
  asignarCodigo(codigoId: number, productoId: number) {
    return this.http.put<CodigoBarras>(`${this.api}/codigos/${codigoId}/asignar/${productoId}`, {});
  }
  liberarCodigo(codigoId: number) {
    return this.http.put<CodigoBarras>(`${this.api}/codigos/${codigoId}/liberar`, {});
  }

  // ---------- Ventas ----------
  crearVenta(v: VentaRequest) {
    return this.http.post<Venta>(`${this.api}/ventas`, v);
  }
  ventas(f: {
    desde?: string;
    hasta?: string;
    vendedorId?: number | null;
    estado?: EstadoVenta | '';
    folio?: string;
    page?: number;
    size?: number;
  }) {
    return this.http.get<Page<Venta>>(`${this.api}/ventas`, { params: params(f) });
  }
  venta(id: number) {
    return this.http.get<Venta>(`${this.api}/ventas/${id}`);
  }
  cancelarVenta(id: number, motivo: string) {
    return this.http.post<Venta>(`${this.api}/ventas/${id}/cancelar`, { motivo });
  }

  // ---------- Reportes ----------
  reporteVentas(desde: string, hasta: string) {
    return this.http.get<ResumenVentas>(`${this.api}/reportes/ventas`, { params: params({ desde, hasta }) });
  }
  reporteProductosVendidos(desde: string, hasta: string) {
    return this.http.get<ProductoVendido[]>(`${this.api}/reportes/productos-vendidos`, {
      params: params({ desde, hasta }),
    });
  }
  reporteInventario() {
    return this.http.get<ReporteInventario>(`${this.api}/reportes/inventario`);
  }
  reporteMovimientos(desde: string, hasta: string) {
    return this.http.get<Page<Movimiento>>(`${this.api}/reportes/movimientos`, {
      params: params({ desde, hasta, size: 500 }),
    });
  }

  // ---------- Usuarios ----------
  usuarios() {
    return this.http.get<Usuario[]>(`${this.api}/usuarios`);
  }
  crearUsuario(u: UsuarioRequest) {
    return this.http.post<Usuario>(`${this.api}/usuarios`, u);
  }
  actualizarUsuario(id: number, u: UsuarioRequest) {
    return this.http.put<Usuario>(`${this.api}/usuarios/${id}`, u);
  }
  activarUsuario(id: number, activo: boolean) {
    return this.http.patch<Usuario>(`${this.api}/usuarios/${id}/${activo ? 'activar' : 'desactivar'}`, {});
  }

  // ---------- Proveedores ----------
  proveedores(q = '', incluirInactivos = false) {
    return this.http.get<Proveedor[]>(`${this.api}/proveedores`, { params: params({ q, incluirInactivos }) });
  }
  crearProveedor(p: ProveedorRequest) {
    return this.http.post<Proveedor>(`${this.api}/proveedores`, p);
  }
  actualizarProveedor(id: number, p: ProveedorRequest) {
    return this.http.put<Proveedor>(`${this.api}/proveedores/${id}`, p);
  }
  activarProveedor(id: number, activo: boolean) {
    return this.http.patch<Proveedor>(`${this.api}/proveedores/${id}/${activo ? 'activar' : 'desactivar'}`, {});
  }

  // ---------- Compras ----------
  crearCompra(c: CompraRequest) {
    return this.http.post<Compra>(`${this.api}/compras`, c);
  }
  compras(f: {
    desde?: string;
    hasta?: string;
    proveedorId?: number | null;
    estado?: EstadoCompra | '';
    q?: string;
    page?: number;
    size?: number;
  }) {
    return this.http.get<Page<Compra>>(`${this.api}/compras`, { params: params(f) });
  }
  compra(id: number) {
    return this.http.get<Compra>(`${this.api}/compras/${id}`);
  }
  cancelarCompra(id: number, motivo: string) {
    return this.http.post<Compra>(`${this.api}/compras/${id}/cancelar`, { motivo });
  }
  reporteCompras(desde: string, hasta: string) {
    return this.http.get<ResumenCompras>(`${this.api}/reportes/compras`, { params: params({ desde, hasta }) });
  }

  // ---------- Configuración ----------
  negocio() {
    return this.http.get<Negocio>(`${this.api}/config/negocio`);
  }
}
