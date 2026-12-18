package com.pos.controller;

import com.pos.dto.UsuarioDtos.CambioPasswordRequest;
import com.pos.dto.UsuarioDtos.UsuarioDto;
import com.pos.dto.UsuarioDtos.UsuarioRequest;
import com.pos.security.UsuarioActual;
import com.pos.service.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Alta y administración de vendedores (solo ADMIN, ver SecurityConfig). */
@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioService usuarioService;
    private final UsuarioActual usuarioActual;

    public UsuarioController(UsuarioService usuarioService, UsuarioActual usuarioActual) {
        this.usuarioService = usuarioService;
        this.usuarioActual = usuarioActual;
    }

    @GetMapping
    public List<UsuarioDto> listar() {
        return usuarioService.listar();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioDto crear(@Valid @RequestBody UsuarioRequest req) {
        return usuarioService.crear(req);
    }

    @PutMapping("/{id}")
    public UsuarioDto actualizar(@PathVariable Long id, @Valid @RequestBody UsuarioRequest req) {
        return usuarioService.actualizar(id, req, usuarioActual.obtener());
    }

    @PatchMapping("/{id}/activar")
    public UsuarioDto activar(@PathVariable Long id) {
        return usuarioService.cambiarEstado(id, true, usuarioActual.obtener());
    }

    @PatchMapping("/{id}/desactivar")
    public UsuarioDto desactivar(@PathVariable Long id) {
        return usuarioService.cambiarEstado(id, false, usuarioActual.obtener());
    }

    @PutMapping("/{id}/password")
    public ResponseEntity<Void> cambiarPassword(@PathVariable Long id, @Valid @RequestBody CambioPasswordRequest req) {
        usuarioService.cambiarPassword(id, req.password());
        return ResponseEntity.noContent().build();
    }
}
