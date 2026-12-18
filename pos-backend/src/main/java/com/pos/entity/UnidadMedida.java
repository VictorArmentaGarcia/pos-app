package com.pos.entity;

public enum UnidadMedida {
    /** Unidades enteras. */
    PIEZA,
    /** Sólidos a granel (precio por kilogramo). */
    KILOGRAMO,
    /** Líquidos a granel (precio por litro). */
    LITRO;

    public boolean admiteDecimales() {
        return this != PIEZA;
    }
}
