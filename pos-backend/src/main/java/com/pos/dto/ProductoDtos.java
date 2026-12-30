package com.pos.dto;

import com.pos.entity.*;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class ProductoDtos {

    private ProductoDtos() {
    }

    public record ProductoDto(Long id, String codigo, String codigoBarras, String nombre, String descripcion, 
    		String categoria, TipoProducto tipo, EstadoFisico estadoFisico, UnidadMedida unidadMedida,
    		Long proveedorPrincipalId, BigDecimal precioCompra, BigDecimal precioVenta,
    		BigDecimal stock, BigDecimal stockMinimo, boolean bajoStock, boolean activo,
    		LocalDateTime fechaCreacion, LocalDateTime fechaActualizacion) {
        public static ProductoDto from(Producto p) {
            return new ProductoDto(p.getId(), p.getCodigo(), p.getCodigoBarras(), p.getNombre(), p.getDescripcion(),
                    p.getCategoria(), p.getTipo(), p.getEstadoFisico(), p.getUnidadMedida(),
                    p.getProveedorPrincipalId(), p.getPrecioCompra(), p.getPrecioVenta(),
                    p.getStock(), p.getStockMinimo(), p.isBajoStock(), p.isActivo(),
                    p.getFechaCreacion(), p.getFechaActualizacion());
        }
    }

    public record ProductoRequest(
            @Size(max = 50) String codigoBarras,
            @NotBlank(message = "El nombre es obligatorio") @Size(max = 150) String nombre,
            @Size(max = 30) String codigo,
            @Size(max = 500) String descripcion,
            @Size(max = 80) String categoria,
            @NotNull(message = "El tipo de producto es obligatorio") TipoProducto tipo,
            @NotNull(message = "Indica si es sólido o líquido") EstadoFisico estadoFisico,
            @NotNull(message = "La unidad de medida es obligatoria") UnidadMedida unidadMedida,
            @PositiveOrZero BigDecimal precioCompra,
            @NotNull(message = "El precio de venta es obligatorio") @Positive(message = "El precio de venta debe ser mayor a 0") BigDecimal precioVenta,
            /* Solo se usa al dar de alta. Después el stock se mueve con entradas/ajustes. */
            @PositiveOrZero BigDecimal stockInicial,
            @PositiveOrZero BigDecimal stockMinimo,
            /* Para productos SIN_CODIGO / A_GRANEL: generar código interno automáticamente. */
            boolean generarCodigo,
            FormatoCodigo formatoCodigo,
            @NotNull(message = "El id proveedor es obligatorio") Long proveedorPrincipalId) {
    }

    public record EntradaStockRequest(
            @NotNull @Positive(message = "La cantidad debe ser mayor a 0") BigDecimal cantidad,
            @Size(max = 300) String nota) {
    }

    public record AjusteStockRequest(
            @NotNull @PositiveOrZero(message = "El stock no puede ser negativo") BigDecimal nuevoStock,
            @NotBlank(message = "Indica el motivo del ajuste") @Size(max = 300) String nota) {
    }

    public record MovimientoDto(Long id, Long productoId, String productoNombre, UnidadMedida unidadMedida,
                                TipoMovimiento tipo, BigDecimal cantidad, BigDecimal stockAnterior,
                                BigDecimal stockNuevo, String referencia, String nota, String usuario,
                                LocalDateTime fecha) {
        public static MovimientoDto from(MovimientoInventario m) {
            return new MovimientoDto(m.getId(), m.getProducto().getId(), m.getProducto().getNombre(),
                    m.getProducto().getUnidadMedida(), m.getTipo(), m.getCantidad(), m.getStockAnterior(),
                    m.getStockNuevo(), m.getReferencia(), m.getNota(),
                    m.getUsuario() != null ? m.getUsuario().getNombreCompleto() : null, m.getFecha());
        }
    }
}
