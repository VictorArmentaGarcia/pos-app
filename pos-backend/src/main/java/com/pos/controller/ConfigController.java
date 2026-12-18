package com.pos.controller;

import com.pos.config.NegocioProperties;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Datos del negocio para el encabezado del ticket. */
@RestController
@RequestMapping("/api/config")
public class ConfigController {

    private final NegocioProperties negocio;

    public ConfigController(NegocioProperties negocio) {
        this.negocio = negocio;
    }

    @GetMapping("/negocio")
    public NegocioProperties negocio() {
        return negocio;
    }
}
