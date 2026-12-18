package com.pos.entity;

public enum FormatoCodigo {
    /** 13 dígitos. Se usa prefijo 20 (uso interno de tienda, no choca con códigos comerciales). */
    EAN13,
    /** Alfanumérico, útil para etiquetas internas. */
    CODE128
}
