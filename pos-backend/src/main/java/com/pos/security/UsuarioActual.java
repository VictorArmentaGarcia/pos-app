package com.pos.security;

import com.pos.entity.Rol;
import com.pos.entity.Usuario;
import com.pos.exception.NotFoundException;
import com.pos.repository.UsuarioRepository;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** Obtiene el usuario autenticado de la petición en curso. */
@Component
public class UsuarioActual {

    private final UsuarioRepository usuarioRepository;

    public UsuarioActual(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    public Usuario obtener() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw new AuthenticationCredentialsNotFoundException("No autenticado");
        }
        return usuarioRepository.findByUsernameIgnoreCase(auth.getName())
                .orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
    }

    public boolean esAdmin() {
        return obtener().getRol() == Rol.ADMIN;
    }
}
