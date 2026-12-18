package com.pos.controller;

import com.pos.dto.CodigoDtos.CodigoBarrasDto;
import com.pos.dto.CodigoDtos.GenerarCodigosRequest;
import com.pos.dto.PageDto;
import com.pos.entity.FormatoCodigo;
import com.pos.security.UsuarioActual;
import com.pos.service.CodigoBarrasService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.List;

/** Generador y registro de códigos de barras (solo ADMIN, excepto /render). */
@RestController
@RequestMapping("/api/codigos")
public class CodigoBarrasController {

    private final CodigoBarrasService service;
    private final UsuarioActual usuarioActual;

    public CodigoBarrasController(CodigoBarrasService service, UsuarioActual usuarioActual) {
        this.service = service;
        this.usuarioActual = usuarioActual;
    }

    @GetMapping
    public PageDto<CodigoBarrasDto> listar(@RequestParam(required = false) String q,
                                           @RequestParam(defaultValue = "false") boolean soloLibres,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "30") int size) {
        return service.listar(q, soloLibres, Math.max(page, 0), Math.min(Math.max(size, 1), 200));
    }

    @PostMapping("/generar")
    @ResponseStatus(HttpStatus.CREATED)
    public List<CodigoBarrasDto> generar(@Valid @RequestBody GenerarCodigosRequest req) {
        return service.generar(req, usuarioActual.obtener());
    }

    @PutMapping("/{id}/asignar/{productoId}")
    public CodigoBarrasDto asignar(@PathVariable Long id, @PathVariable Long productoId) {
        return service.asignar(id, productoId);
    }

    @PutMapping("/{id}/liberar")
    public CodigoBarrasDto liberar(@PathVariable Long id) {
        return service.liberar(id);
    }

    /** Imagen PNG del código: /api/codigos/render?valor=2000000000015&formato=EAN13 */
    @GetMapping(value = "/render", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> render(@RequestParam String valor,
                                         @RequestParam(defaultValue = "CODE128") FormatoCodigo formato,
                                         @RequestParam(defaultValue = "300") int ancho,
                                         @RequestParam(defaultValue = "100") int alto) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofDays(30)))
                .contentType(MediaType.IMAGE_PNG)
                .body(service.renderPng(valor, formato, ancho, alto));
    }
}
