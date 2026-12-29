package com.pos.controller;

import com.pos.dto.CompraDtos.CancelarCompraRequest;
import com.pos.dto.CompraDtos.CompraDto;
import com.pos.dto.CompraDtos.CompraRequest;
import com.pos.dto.PageDto;
import com.pos.entity.EstadoCompra;
import com.pos.security.UsuarioActual;
import com.pos.service.CompraService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

/** Compras a proveedores (solo ADMIN, ver SecurityConfig). */
@RestController
@RequestMapping("/api/compras")
public class CompraController {

    private final CompraService service;
    private final UsuarioActual usuarioActual;

    public CompraController(CompraService service, UsuarioActual usuarioActual) {
        this.service = service;
        this.usuarioActual = usuarioActual;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CompraDto crear(@Valid @RequestBody CompraRequest req) {
        return service.crear(req, usuarioActual.obtener());
    }

    @GetMapping
    public PageDto<CompraDto> listar(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) Long proveedorId,
            @RequestParam(required = false) EstadoCompra estado,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.listar(desde, hasta, proveedorId, estado, q, Math.max(page, 0),
                Math.min(Math.max(size, 1), 200));
    }

    @GetMapping("/{id}")
    public CompraDto obtener(@PathVariable Long id) {
        return service.obtener(id);
    }

    @PostMapping("/{id}/cancelar")
    public CompraDto cancelar(@PathVariable Long id, @Valid @RequestBody CancelarCompraRequest req) {
        return service.cancelar(id, req.motivo(), usuarioActual.obtener());
    }
}
