package com.pos.dto;

import com.pos.entity.Proveedor;
import jakarta.validation.constraints.*;

import java.time.LocalDateTime;

public final class ProveedorDtos {

    private ProveedorDtos() {
    }

    public record ProveedorDto(Long id, String nombre, String razonSocial, String rfc, String contacto,
                               String telefono, String email, String direccion, int diasCredito, String notas,
                               boolean activo, LocalDateTime fechaCreacion) {
        public static ProveedorDto from(Proveedor p) {
            return new ProveedorDto(p.getId(), p.getNombre(), p.getRazonSocial(), p.getRfc(), p.getContacto(),
                    p.getTelefono(), p.getEmail(), p.getDireccion(), p.getDiasCredito(), p.getNotas(),
                    p.isActivo(), p.getFechaCreacion());
        }
    }

    public record ProveedorRequest(
            @NotBlank(message = "El nombre del proveedor es obligatorio") @Size(max = 150) String nombre,
            @Size(max = 200) String razonSocial,
            @Pattern(regexp = "^$|^[A-ZÑ&a-zñ]{3,4}\\d{6}[A-Za-z0-9]{3}$", message = "RFC con formato inválido")
            String rfc,
            @Size(max = 120) String contacto,
            @Size(max = 30) String telefono,
            @Email(message = "Correo inválido") @Size(max = 120) String email,
            @Size(max = 300) String direccion,
            @Min(0) @Max(365) Integer diasCredito,
            @Size(max = 500) String notas) {
    }
}
