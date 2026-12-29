package com.pos.dto;

import com.pos.entity.MetodoPago;
import com.pos.entity.UnidadMedida;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class ReporteDtos {

    private ReporteDtos() {
    }

    public record VentaPorDia(LocalDate dia, long numeroVentas, BigDecimal total) {
    }

    public record VentaPorVendedor(Long vendedorId, String vendedor, long numeroVentas, BigDecimal total) {
    }

    public record VentaPorMetodo(MetodoPago metodoPago, long numeroVentas, BigDecimal total) {
    }

    public record ResumenVentas(LocalDate desde, LocalDate hasta, long numeroVentas, BigDecimal totalVendido,
                                BigDecimal ticketPromedio, long ventasCanceladas, List<VentaPorDia> porDia,
                                List<VentaPorVendedor> porVendedor, List<VentaPorMetodo> porMetodoPago) {
    }

    public record ProductoVendido(Long productoId, String nombre, UnidadMedida unidadMedida, BigDecimal cantidad,
                                  BigDecimal importe) {
    }

    public record ReporteInventario(long totalProductos, long productosBajoStock, long productosAgotados,
                                    BigDecimal valorCosto, BigDecimal valorVenta,
                                    List<ProductoDtos.ProductoDto> productos) {
    }

    public record AlertaStock(long total, List<ProductoDtos.ProductoDto> productos) {
    }
    
    public record CompraPorDia(LocalDate dia, long numeroCompras, BigDecimal total) {
    }

    public record CompraPorProveedor(Long proveedorId, String proveedor, long numeroCompras, BigDecimal total) {
    }

    public record ResumenCompras(LocalDate desde, LocalDate hasta, long numeroCompras, BigDecimal totalComprado,
                                 List<CompraPorDia> porDia, List<CompraPorProveedor> porProveedor,
                                 List<ProductoVendido> productos) {
    }
}
