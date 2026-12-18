package com.pos.entity;

public enum Rol {
    /** Acceso total: productos, inventario, usuarios, reportes, cancelaciones. */
    ADMIN,
    /** Puede vender, consultar productos y ver sus propias ventas. */
    VENDEDOR
}
