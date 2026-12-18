package com.pos.controller;

import com.pos.dto.AuthDtos.LoginRequest;
import com.pos.dto.AuthDtos.LoginResponse;
import com.pos.dto.UsuarioDtos.CambioPasswordRequest;
import com.pos.dto.UsuarioDtos.UsuarioDto;
import com.pos.entity.Usuario;
import com.pos.exception.NotFoundException;
import com.pos.repository.UsuarioRepository;
import com.pos.security.JwtService;
import com.pos.security.UsuarioActual;
import com.pos.service.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final UsuarioRepository usuarioRepository;
    private final JwtService jwtService;
    private final UsuarioActual usuarioActual;
    private final UsuarioService usuarioService;

    public AuthController(AuthenticationManager authenticationManager, UsuarioRepository usuarioRepository,
                          JwtService jwtService, UsuarioActual usuarioActual, UsuarioService usuarioService) {
        this.authenticationManager = authenticationManager;
        this.usuarioRepository = usuarioRepository;
        this.jwtService = jwtService;
        this.usuarioActual = usuarioActual;
        this.usuarioService = usuarioService;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        // Lanza BadCredentialsException / DisabledException si falla (manejadas en GlobalExceptionHandler)
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(req.username().trim(), req.password()));
        Usuario u = usuarioRepository.findByUsernameIgnoreCase(req.username().trim())
                .orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
        return new LoginResponse(jwtService.generarToken(u), jwtService.getExpirationMinutes(), UsuarioDto.from(u));
    }

    @GetMapping("/me")
    public UsuarioDto me() {
        return UsuarioDto.from(usuarioActual.obtener());
    }

    /** Cualquier usuario puede cambiar su propia contraseña. */
    @PutMapping("/password")
    public ResponseEntity<Void> cambiarMiPassword(@Valid @RequestBody CambioPasswordRequest req) {
        usuarioService.cambiarPassword(usuarioActual.obtener().getId(), req.password());
        return ResponseEntity.noContent().build();
    }
}
