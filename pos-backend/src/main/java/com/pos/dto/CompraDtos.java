package com.pos.dto;

import com.pos.entity.Compra;
import com.pos.entity.DetalleCompra;
import com.pos.entity.EstadoCompra;
import com.pos.entity.UnidadMedida;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class CompraDtos {

    private CompraDtos() {
    }

    public record ItemCompraRequest(
            @NotNull(message = "Producto obligatorio") Long productoId,
            @NotNull @Positive(message = "La cantidad debe ser mayor a 0") BigDecimal cantidad,
            @NotNull @PositiveOrZero(message = "El costo no puede ser negativo") BigDecimal costoUnitario) {
    }

    public record CompraRequest(
            @NotNull(message = "Selecciona el proveedor") Long proveedorId,
            @Size(max = 60) String numeroFactura,
            LocalDate fechaFactura,
            @Size(max = 500) String notas,
            /* true = los costos capturados ya incluyen IVA (se desglosa con la tasa del negocio). */
            boolean costosIncluyenIva,
            /* true = actualizar el precio de compra del producto con el costo de esta compra. */
            boolean actualizarCosto,
            @NotEmpty(message = "La compra no tiene productos") List<@Valid ItemCompraRequest> items) {
    }

    public record CancelarCompraRequest(
            @NotBlank(message = "Indica el motivo de cancelación") @Size(max = 300) String motivo) {
    }

    public record DetalleCompraDto(Long id, Long productoId, String nombreProducto, UnidadMedida unidadMedida,
                                   BigDecimal cantidad, BigDecimal costoUnitario, BigDecimal importe) {
        public static DetalleCompraDto from(DetalleCompra d) {
            return new DetalleCompraDto(d.getId(), d.getProducto().getId(), d.getNombreProducto(),
                    d.getUnidadMedida(), d.getCantidad(), d.getCostoUnitario(), d.getImporte());
        }
    }

    public record CompraDto(Long id, String folio, Long proveedorId, String proveedorNombre, LocalDateTime fecha,
                            LocalDate fechaFactura, String numeroFactura, String usuario, BigDecimal subtotal,
                            BigDecimal impuestos, BigDecimal total, EstadoCompra estado, String notas,
                            String motivoCancelacion, LocalDateTime fechaCancelacion,
                            List<DetalleCompraDto> detalles) {
        public static CompraDto from(Compra c, boolean incluirDetalles) {
            return new CompraDto(c.getId(), c.getFolio(), c.getProveedor().getId(), c.getProveedor().getNombre(),
                    c.getFecha(), c.getFechaFactura(), c.getNumeroFactura(), c.getUsuario().getNombreCompleto(),
                    c.getSubtotal(), c.getImpuestos(), c.getTotal(), c.getEstado(), c.getNotas(),
                    c.getMotivoCancelacion(), c.getFechaCancelacion(),
                    incluirDetalles ? c.getDetalles().stream().map(DetalleCompraDto::from).toList() : List.of());
        }
    }
}
