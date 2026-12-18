package com.pos.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;

/** Datos del negocio que se imprimen en el ticket. */
@ConfigurationProperties(prefix = "app.negocio")
public record NegocioProperties(String nombre, String direccion, String telefono, String rfc,
                                String mensajeTicket, BigDecimal tasaIva) {

    public NegocioProperties {
        if (tasaIva == null) {
            tasaIva = BigDecimal.ZERO;
        }
    }
}
