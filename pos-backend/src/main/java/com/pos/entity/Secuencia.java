package com.pos.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Contadores consecutivos seguros entre varios equipos (folios de venta y
 * códigos internos). Se bloquea la fila al incrementarla.
 */
@Entity
@Table(name = "secuencias")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Secuencia {

    public static final String FOLIO_VENTA = "FOLIO_VENTA";
    public static final String CODIGO_INTERNO = "CODIGO_INTERNO";
    public static final String FOLIO_COMPRA = "FOLIO_COMPRA";

    @Id
    @Column(length = 40)
    private String nombre;

    @Column(nullable = false)
    private long valor;
}
