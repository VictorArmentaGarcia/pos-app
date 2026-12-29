import { HttpErrorResponse } from '@angular/common/http';
import { MetodoPago, TipoMovimiento, TipoProducto, UnidadMedida } from './models';

export const TIPOS_PRODUCTO: { valor: TipoProducto; etiqueta: string; ayuda: string }[] = [
  {
    valor: 'CON_CODIGO_BARRAS',
    etiqueta: 'Contable con código de barras',
    ayuda: 'Se vende por pieza y ya trae código de fábrica.',
  },
  {
    valor: 'SIN_CODIGO',
    etiqueta: 'Nuevo sin código',
    ayuda: 'Llega sin código; el sistema puede generarle uno interno.',
  },
  {
    valor: 'A_GRANEL',
    etiqueta: 'A granel',
    ayuda: 'Se vende por peso (kg) o volumen (L) con decimales.',
  },
];

export const ETIQUETA_TIPO: Record<TipoProducto, string> = {
  CON_CODIGO_BARRAS: 'Con código',
  SIN_CODIGO: 'Sin código',
  A_GRANEL: 'A granel',
};

export const ABREV_UNIDAD: Record<UnidadMedida, string> = {
  PIEZA: 'pza',
  KILOGRAMO: 'kg',
  LITRO: 'L',
};

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  EFECTIVO: 'Efectivo',
  TARJETA: 'Tarjeta',
  TRANSFERENCIA: 'Transferencia',
};

export const ETIQUETA_MOVIMIENTO: Record<TipoMovimiento, string> = {
  ALTA_INICIAL: 'Alta inicial',
  ENTRADA: 'Entrada',
  SALIDA_VENTA: 'Venta',
  AJUSTE: 'Ajuste',
  CANCELACION_VENTA: 'Cancelación venta',
  COMPRA: 'Compra',
  CANCELACION_COMPRA: 'Cancelación compra',
};

/** Muestra cantidades sin ceros sobrantes: 2 pza, 0.25 kg, 1.5 L. */
export function cantidad(valor: number | null | undefined, unidad?: UnidadMedida): string {
  const n = Number(valor ?? 0);
  const texto = unidad === 'PIEZA' ? n.toFixed(0) : String(Number(n.toFixed(3)));
  return unidad ? `${texto} ${ABREV_UNIDAD[unidad]}` : texto;
}

const MXN = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
export function dinero(valor: number | null | undefined): string {
  return MXN.format(Number(valor ?? 0));
}

/** Extrae el mensaje de error que envía el backend. */
export function mensajeError(err: unknown, porDefecto = 'Ocurrió un error'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No hay conexión con el servidor';
    const body = err.error as { message?: string } | null;
    if (body && typeof body === 'object' && body.message) return body.message;
  }
  return porDefecto;
}

/** Fecha local en formato yyyy-MM-dd. */
export function hoyISO(offsetDias = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return '';
  // Safari no acepta más de 3 decimales en los segundos (el backend envía microsegundos)
  const d = new Date(iso.replace(/(\.\d{3})\d+/, '$1'));
  return d.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

/** Descarga un CSV (abre bien en Excel gracias al BOM UTF-8). */
export function descargarCsv(nombre: string, encabezados: string[], filas: (string | number | null)[][]): void {
  const esc = (v: string | number | null) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [encabezados, ...filas].map((f) => f.map(esc).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre.endsWith('.csv') ? nombre : `${nombre}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Imprime solo el elemento indicado (ticket u hoja de etiquetas).
 * Se copia a un contenedor directo de <body> y el CSS de impresión
 * (styles.css) oculta el resto de la aplicación. Funciona igual en
 * computadora y en celular (Android/iOS permiten imprimir o guardar PDF).
 */
export function imprimir(selector: string, modo: 'ticket' | 'etiquetas'): void {
  const origen = document.querySelector(selector);
  if (!origen) return;
  let zona = document.getElementById('zona-impresion');
  if (!zona) {
    zona = document.createElement('div');
    zona.id = 'zona-impresion';
    document.body.appendChild(zona);
  }
  zona.className = `zona-${modo}`;
  zona.innerHTML = '';
  zona.appendChild(origen.cloneNode(true));
  document.body.classList.add('imprimiendo');
  const limpiar = () => {
    window.removeEventListener('afterprint', limpiar);
    setTimeout(() => document.body.classList.remove('imprimiendo'), 1000);
  };
  window.addEventListener('afterprint', limpiar);
  setTimeout(() => window.print(), 50);
}
