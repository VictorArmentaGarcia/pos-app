package com.pos.dto;

import com.pos.entity.Rol;
import com.pos.entity.Usuario;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class UsuarioDtos {

    private UsuarioDtos() {
    }

    public record UsuarioDto(Long id, String username, String nombreCompleto, Rol rol, boolean activo,
                             LocalDateTime fechaCreacion) {
        public static UsuarioDto from(Usuario u) {
            return new UsuarioDto(u.getId(), u.getUsername(), u.getNombreCompleto(), u.getRol(), u.isActivo(),
                    u.getFechaCreacion());
        }
    }

    /** Alta y edición. En edición la contraseña es opcional (si viene vacía no se cambia). */
    public record UsuarioRequest(
            @NotBlank(message = "El usuario es obligatorio")
            @Size(min = 3, max = 50, message = "El usuario debe tener entre 3 y 50 caracteres")
            @Pattern(regexp = "^[a-zA-Z0-9._-]+$", message = "El usuario solo puede tener letras, números, punto, guion y guion bajo")
            String username,
            String password,
            @NotBlank(message = "El nombre es obligatorio") @Size(max = 120) String nombreCompleto,
            @NotNull(message = "El rol es obligatorio") Rol rol,
            Boolean activo) {
    }

    public record CambioPasswordRequest(
            @NotBlank @Size(min = 6, message = "La contraseña debe tener al menos 6 caracteres") String password) {
    }
}
