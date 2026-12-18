package com.pos.entity;

public enum TipoProducto {
    /** Se vende por peso o volumen (kg / L), admite cantidades decimales. */
    A_GRANEL,
    /** Producto nuevo que llega sin código; el sistema le puede generar uno interno. */
    SIN_CODIGO,
    /** Producto contable (por pieza) que ya trae su código de barras de fábrica. */
    CON_CODIGO_BARRAS
}
