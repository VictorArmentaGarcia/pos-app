package com.pos.dto;

import com.pos.entity.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class VentaDtos {

    private VentaDtos() {
    }

    public record ItemVentaRequest(
            @NotNull(message = "Producto obligatorio") Long productoId,
            @NotNull @Positive(message = "La cantidad debe ser mayor a 0") BigDecimal cantidad) {
    }

    public record VentaRequest(
            @NotEmpty(message = "La venta no tiene productos") List<@Valid ItemVentaRequest> items,
            @NotNull(message = "El método de pago es obligatorio") MetodoPago metodoPago,
            @PositiveOrZero BigDecimal montoRecibido,
            @PositiveOrZero BigDecimal descuento) {
    }

    public record CancelarVentaRequest(
            @NotBlank(message = "Indica el motivo de cancelación") @Size(max = 300) String motivo) {
    }

    public record DetalleVentaDto(Long id, Long productoId, String codigoBarras, String nombreProducto,
                                  UnidadMedida unidadMedida, BigDecimal cantidad, BigDecimal precioUnitario,
                                  BigDecimal importe) {
        public static DetalleVentaDto from(DetalleVenta d) {
            return new DetalleVentaDto(d.getId(), d.getProducto().getId(), d.getCodigoBarras(),
                    d.getNombreProducto(), d.getUnidadMedida(), d.getCantidad(), d.getPrecioUnitario(),
                    d.getImporte());
        }
    }

    public record VentaDto(Long id, String folio, LocalDateTime fecha, Long vendedorId, String vendedorNombre,
                           BigDecimal subtotal, BigDecimal impuestos, BigDecimal descuento, BigDecimal total,
                           MetodoPago metodoPago, BigDecimal montoRecibido, BigDecimal cambio, EstadoVenta estado,
                           String motivoCancelacion, LocalDateTime fechaCancelacion, int numeroArticulos,
                           List<DetalleVentaDto> detalles) {

        public static VentaDto from(Venta v, boolean incluirDetalles) {
            List<DetalleVentaDto> det = incluirDetalles
                    ? v.getDetalles().stream().map(DetalleVentaDto::from).toList()
                    : List.of();
            return new VentaDto(v.getId(), v.getFolio(), v.getFecha(), v.getVendedor().getId(),
                    v.getVendedor().getNombreCompleto(), v.getSubtotal(), v.getImpuestos(), v.getDescuento(),
                    v.getTotal(), v.getMetodoPago(), v.getMontoRecibido(), v.getCambio(), v.getEstado(),
                    v.getMotivoCancelacion(), v.getFechaCancelacion(),
                    incluirDetalles ? v.getDetalles().size() : 0, det);
        }
    }
}
