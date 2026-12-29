package com.pos.controller;

import com.pos.dto.ProveedorDtos.ProveedorDto;
import com.pos.dto.ProveedorDtos.ProveedorRequest;
import com.pos.service.ProveedorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Catálogo de proveedores (solo ADMIN, ver SecurityConfig). */
@RestController
@RequestMapping("/api/proveedores")
public class ProveedorController {

    private final ProveedorService service;

    public ProveedorController(ProveedorService service) {
        this.service = service;
    }

    @GetMapping
    public List<ProveedorDto> listar(@RequestParam(required = false) String q,
                                     @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        return service.listar(q, incluirInactivos);
    }

    @GetMapping("/{id}")
    public ProveedorDto obtener(@PathVariable Long id) {
        return service.obtener(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProveedorDto crear(@Valid @RequestBody ProveedorRequest req) {
        return service.crear(req);
    }

    @PutMapping("/{id}")
    public ProveedorDto actualizar(@PathVariable Long id, @Valid @RequestBody ProveedorRequest req) {
        return service.actualizar(id, req);
    }

    @PatchMapping("/{id}/activar")
    public ProveedorDto activar(@PathVariable Long id) {
        return service.cambiarEstado(id, true);
    }

    @PatchMapping("/{id}/desactivar")
    public ProveedorDto desactivar(@PathVariable Long id) {
        return service.cambiarEstado(id, false);
    }
}
