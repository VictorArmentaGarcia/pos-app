package com.pos.dto;

import com.pos.entity.CodigoBarras;
import com.pos.entity.FormatoCodigo;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDateTime;

public final class CodigoDtos {

    private CodigoDtos() {
    }

    public record CodigoBarrasDto(Long id, String codigo, FormatoCodigo formato, Long productoId,
                                  String productoNombre, String generadoPor, LocalDateTime fechaGeneracion) {
        public static CodigoBarrasDto from(CodigoBarras c) {
            return new CodigoBarrasDto(c.getId(), c.getCodigo(), c.getFormato(),
                    c.getProducto() != null ? c.getProducto().getId() : null,
                    c.getProducto() != null ? c.getProducto().getNombre() : null,
                    c.getGeneradoPor() != null ? c.getGeneradoPor().getNombreCompleto() : null,
                    c.getFechaGeneracion());
        }
    }

    public record GenerarCodigosRequest(
            @NotNull(message = "El formato es obligatorio") FormatoCodigo formato,
            @Min(value = 1, message = "Mínimo 1") @Max(value = 100, message = "Máximo 100 por lote") int cantidad,
            /* Opcional: si se indica (y cantidad = 1) el código se asigna al producto. */
            Long productoId) {
    }
}
