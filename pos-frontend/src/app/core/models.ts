export type Rol = 'ADMIN' | 'VENDEDOR';
export type TipoProducto = 'A_GRANEL' | 'SIN_CODIGO' | 'CON_CODIGO_BARRAS';
export type EstadoFisico = 'SOLIDO' | 'LIQUIDO';
export type UnidadMedida = 'PIEZA' | 'KILOGRAMO' | 'LITRO';
export type FormatoCodigo = 'EAN13' | 'CODE128';
export type MetodoPago = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA';
export type EstadoVenta = 'COMPLETADA' | 'CANCELADA';
export type TipoMovimiento = 'ALTA_INICIAL' | 'ENTRADA' | 'SALIDA_VENTA' | 'AJUSTE' | 'CANCELACION_VENTA';

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Usuario {
  id: number;
  username: string;
  nombreCompleto: string;
  rol: Rol;
  activo: boolean;
  fechaCreacion: string;
}

export interface UsuarioRequest {
  username: string;
  password?: string;
  nombreCompleto: string;
  rol: Rol;
  activo?: boolean;
}

export interface LoginResponse {
  token: string;
  expiraEnMinutos: number;
  usuario: Usuario;
}

export interface Producto {
  id: number;
  codigoBarras: string | null;
  codigo: string | null;
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
  tipo: TipoProducto;
  estadoFisico: EstadoFisico;
  unidadMedida: UnidadMedida;
  precioCompra: number;
  precioVenta: number;
  stock: number;
  stockMinimo: number;
  bajoStock: boolean;
  activo: boolean;
  fechaCreacion: string;
  fechaActualizacion: string;
}

export interface ProductoRequest {
  codigoBarras: string | null;
  codigo: string | null;
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
  tipo: TipoProducto;
  estadoFisico: EstadoFisico;
  unidadMedida: UnidadMedida;
  precioCompra: number | null;
  precioVenta: number | null;
  stockInicial: number | null;
  stockMinimo: number | null;
  generarCodigo: boolean;
  formatoCodigo: FormatoCodigo;
}

export interface Movimiento {
  id: number;
  productoId: number;
  productoNombre: string;
  unidadMedida: UnidadMedida;
  tipo: TipoMovimiento;
  cantidad: number;
  stockAnterior: number;
  stockNuevo: number;
  referencia: string | null;
  nota: string | null;
  usuario: string | null;
  fecha: string;
}

export interface CodigoBarras {
  id: number;
  codigo: string;
  formato: FormatoCodigo;
  productoId: number | null;
  productoNombre: string | null;
  generadoPor: string | null;
  fechaGeneracion: string;
}

export interface DetalleVenta {
  id: number;
  productoId: number;
  codigoBarras: string | null;
  nombreProducto: string;
  unidadMedida: UnidadMedida;
  cantidad: number;
  precioUnitario: number;
  importe: number;
}

export interface Venta {
  id: number;
  folio: string;
  fecha: string;
  vendedorId: number;
  vendedorNombre: string;
  subtotal: number;
  impuestos: number;
  descuento: number;
  total: number;
  metodoPago: MetodoPago;
  montoRecibido: number;
  cambio: number;
  estado: EstadoVenta;
  motivoCancelacion: string | null;
  fechaCancelacion: string | null;
  numeroArticulos: number;
  detalles: DetalleVenta[];
}

export interface VentaRequest {
  items: { productoId: number; cantidad: number }[];
  metodoPago: MetodoPago;
  montoRecibido: number | null;
  descuento: number | null;
}

export interface Negocio {
  nombre: string;
  direccion: string;
  telefono: string;
  rfc: string;
  mensajeTicket: string;
  tasaIva: number;
}

export interface AlertaStock {
  total: number;
  productos: Producto[];
}

export interface ResumenVentas {
  desde: string;
  hasta: string;
  numeroVentas: number;
  totalVendido: number;
  ticketPromedio: number;
  ventasCanceladas: number;
  porDia: { dia: string; numeroVentas: number; total: number }[];
  porVendedor: { vendedorId: number; vendedor: string; numeroVentas: number; total: number }[];
  porMetodoPago: { metodoPago: MetodoPago; numeroVentas: number; total: number }[];
}

export interface ProductoVendido {
  productoId: number;
  nombre: string;
  unidadMedida: UnidadMedida;
  cantidad: number;
  importe: number;
}

export interface ReporteInventario {
  totalProductos: number;
  productosBajoStock: number;
  productosAgotados: number;
  valorCosto: number;
  valorVenta: number;
  productos: Producto[];
}
