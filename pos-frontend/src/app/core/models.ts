export type Rol = 'ADMIN' | 'VENDEDOR';
export type TipoProducto = 'A_GRANEL' | 'SIN_CODIGO' | 'CON_CODIGO_BARRAS';
export type EstadoFisico = 'SOLIDO' | 'LIQUIDO';
export type UnidadMedida = 'PIEZA' | 'KILOGRAMO' | 'LITRO';
export type FormatoCodigo = 'EAN13' | 'CODE128';
export type MetodoPago = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA';
export type EstadoVenta = 'COMPLETADA' | 'CANCELADA';
export type TipoMovimiento =
  | 'ALTA_INICIAL'
  | 'ENTRADA'
  | 'SALIDA_VENTA'
  | 'AJUSTE'
  | 'CANCELACION_VENTA'
  | 'COMPRA'
  | 'CANCELACION_COMPRA';
export type EstadoCompra = 'REGISTRADA' | 'CANCELADA';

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
  proveedorPrincipalId: number | null;
  proveedorPrincipalNombre: string | null;  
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
  proveedorPrincipalId: number | null;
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


export interface Proveedor {
  id: number;
  nombre: string;
  razonSocial: string | null;
  rfc: string | null;
  contacto: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  diasCredito: number;
  notas: string | null;
  activo: boolean;
  fechaCreacion: string;
}

export interface ProveedorRequest {
  nombre: string;
  razonSocial: string | null;
  rfc: string | null;
  contacto: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  diasCredito: number | null;
  notas: string | null;
}

export interface DetalleCompra {
  id: number;
  productoId: number;
  nombreProducto: string;
  unidadMedida: UnidadMedida;
  cantidad: number;
  costoUnitario: number;
  importe: number;
}

export interface Compra {
  id: number;
  folio: string;
  proveedorId: number;
  proveedorNombre: string;
  fecha: string;
  fechaFactura: string | null;
  numeroFactura: string | null;
  usuario: string;
  subtotal: number;
  impuestos: number;
  total: number;
  estado: EstadoCompra;
  notas: string | null;
  motivoCancelacion: string | null;
  fechaCancelacion: string | null;
  detalles: DetalleCompra[];
}

export interface CompraRequest {
  proveedorId: number;
  numeroFactura: string | null;
  fechaFactura: string | null;
  notas: string | null;
  costosIncluyenIva: boolean;
  actualizarCosto: boolean;
  items: { productoId: number; cantidad: number; costoUnitario: number }[];
}

export interface ResumenCompras {
  desde: string;
  hasta: string;
  numeroCompras: number;
  totalComprado: number;
  porDia: { dia: string; numeroCompras: number; total: number }[];
  porProveedor: { proveedorId: number; proveedor: string; numeroCompras: number; total: number }[];
  productos: ProductoVendido[];
}