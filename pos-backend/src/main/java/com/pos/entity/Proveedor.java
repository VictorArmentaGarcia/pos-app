package com.pos.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "proveedores", indexes = @Index(name = "idx_proveedor_nombre", columnList = "nombre"))
@Getter
@Setter
@NoArgsConstructor
public class Proveedor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Nombre comercial. */
    @Column(nullable = false, length = 150)
    private String nombre;

    @Column(name = "razon_social", length = 200)
    private String razonSocial;

    @Column(unique = true, length = 13)
    private String rfc;

    @Column(length = 120)
    private String contacto;

    @Column(length = 30)
    private String telefono;

    @Column(length = 120)
    private String email;

    @Column(length = 300)
    private String direccion;

    @Column(name = "dias_credito", nullable = false)
    private int diasCredito = 0;

    @Column(length = 500)
    private String notas;

    @Column(nullable = false)
    private boolean activo = true;

    @Column(name = "fecha_creacion", nullable = false, updatable = false)
    private LocalDateTime fechaCreacion;

    @PrePersist
    void prePersist() {
        fechaCreacion = LocalDateTime.now();
    }
}
