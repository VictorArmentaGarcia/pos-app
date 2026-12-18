package com.pos.controller;

import com.pos.dto.PageDto;
import com.pos.dto.VentaDtos.CancelarVentaRequest;
import com.pos.dto.VentaDtos.VentaDto;
import com.pos.dto.VentaDtos.VentaRequest;
import com.pos.entity.EstadoVenta;
import com.pos.security.UsuarioActual;
import com.pos.service.VentaService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/ventas")
public class VentaController {

    private final VentaService ventaService;
    private final UsuarioActual usuarioActual;

    public VentaController(VentaService ventaService, UsuarioActual usuarioActual) {
        this.ventaService = ventaService;
        this.usuarioActual = usuarioActual;
    }

    /** Registra la venta a nombre del vendedor autenticado y devuelve el ticket. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public VentaDto crear(@Valid @RequestBody VentaRequest req) {
        return ventaService.crear(req, usuarioActual.obtener());
    }

    @GetMapping
    public PageDto<VentaDto> listar(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) Long vendedorId,
            @RequestParam(required = false) EstadoVenta estado,
            @RequestParam(required = false) String folio,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ventaService.listar(desde, hasta, vendedorId, estado, folio, usuarioActual.obtener(),
                Math.max(page, 0), Math.min(Math.max(size, 1), 200));
    }

    @GetMapping("/{id}")
    public VentaDto obtener(@PathVariable Long id) {
        return ventaService.obtener(id, usuarioActual.obtener());
    }

    @GetMapping("/folio/{folio}")
    public VentaDto porFolio(@PathVariable String folio) {
        return ventaService.obtenerPorFolio(folio, usuarioActual.obtener());
    }

    @PostMapping("/{id}/cancelar")
    @PreAuthorize("hasRole('ADMIN')")
    public VentaDto cancelar(@PathVariable Long id, @Valid @RequestBody CancelarVentaRequest req) {
        return ventaService.cancelar(id, req.motivo(), usuarioActual.obtener());
    }
}
