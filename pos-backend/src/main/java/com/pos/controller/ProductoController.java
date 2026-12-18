package com.pos.controller;

import com.pos.dto.PageDto;
import com.pos.dto.ProductoDtos.*;
import com.pos.dto.ReporteDtos.AlertaStock;
import com.pos.entity.TipoProducto;
import com.pos.security.UsuarioActual;
import com.pos.service.InventarioService;
import com.pos.service.ProductoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/productos")
public class ProductoController {

    private final ProductoService productoService;
    private final InventarioService inventarioService;
    private final UsuarioActual usuarioActual;

    public ProductoController(ProductoService productoService, InventarioService inventarioService,
                              UsuarioActual usuarioActual) {
        this.productoService = productoService;
        this.inventarioService = inventarioService;
        this.usuarioActual = usuarioActual;
    }

    @GetMapping
    public PageDto<ProductoDto> listar(@RequestParam(required = false) String q,
                                       @RequestParam(required = false) TipoProducto tipo,
                                       @RequestParam(defaultValue = "false") boolean bajoStock,
                                       @RequestParam(defaultValue = "false") boolean incluirInactivos,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return productoService.listar(q, tipo, bajoStock, incluirInactivos, Math.max(page, 0),
                Math.min(Math.max(size, 1), 200));
    }

    @GetMapping("/{id}")
    public ProductoDto obtener(@PathVariable Long id) {
        return productoService.obtener(id);
    }

    /** Usado por el lector de código de barras en la pantalla de venta. */
    @GetMapping("/codigo/{codigo}")
    public ProductoDto porCodigo(@PathVariable String codigo) {
        return productoService.buscarPorCodigo(codigo);
    }

    /** Productos por agotarse (stock <= stock mínimo). Visible para todos los usuarios. */
    @GetMapping("/alertas")
    public AlertaStock alertas() {
        return productoService.alertasStock();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public ProductoDto crear(@Valid @RequestBody ProductoRequest req) {
        return productoService.crear(req, usuarioActual.obtener());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ProductoDto actualizar(@PathVariable Long id, @Valid @RequestBody ProductoRequest req) {
        return productoService.actualizar(id, req, usuarioActual.obtener());
    }

    /** Baja lógica (no se borra para conservar el historial de ventas). */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> desactivar(@PathVariable Long id) {
        productoService.cambiarEstado(id, false);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/activar")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> activar(@PathVariable Long id) {
        productoService.cambiarEstado(id, true);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/entrada")
    @PreAuthorize("hasRole('ADMIN')")
    public ProductoDto entrada(@PathVariable Long id, @Valid @RequestBody EntradaStockRequest req) {
        return productoService.entrada(id, req, usuarioActual.obtener());
    }

    @PostMapping("/{id}/ajuste")
    @PreAuthorize("hasRole('ADMIN')")
    public ProductoDto ajuste(@PathVariable Long id, @Valid @RequestBody AjusteStockRequest req) {
        return productoService.ajuste(id, req, usuarioActual.obtener());
    }

    @GetMapping("/{id}/movimientos")
    @PreAuthorize("hasRole('ADMIN')")
    public PageDto<MovimientoDto> movimientos(@PathVariable Long id,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "50") int size) {
        return inventarioService.porProducto(id, page, size);
    }
}
