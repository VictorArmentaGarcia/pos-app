package com.pos.service;

import com.pos.dto.ProductoDtos.ProductoDto;
import com.pos.dto.ReporteDtos.*;
import com.pos.entity.MetodoPago;
import com.pos.entity.Producto;
import com.pos.entity.UnidadMedida;
import com.pos.repository.CompraRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.VentaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class ReporteService {

    private final VentaRepository ventaRepository;
    private final ProductoRepository productoRepository;
    private final CompraRepository compraRepository;

    public ReporteService(VentaRepository ventaRepository, ProductoRepository productoRepository, 
    		CompraRepository compraRepository) {
        this.ventaRepository = ventaRepository;
        this.productoRepository = productoRepository;
        this.compraRepository = compraRepository;
    }
    
    public ResumenCompras resumenCompras(LocalDate desde, LocalDate hasta) {
        LocalDateTime ini = desde.atStartOfDay();
        LocalDateTime fin = hasta.plusDays(1).atStartOfDay();
        List<CompraPorDia> porDia = compraRepository.comprasPorDia(ini, fin).stream()
                .map(r -> new CompraPorDia(aFecha(r[0]), num(r[1]).longValue(), dec(r[2])))
                .toList();
        List<CompraPorProveedor> porProveedor = compraRepository.comprasPorProveedor(ini, fin).stream()
                .map(r -> new CompraPorProveedor(num(r[0]).longValue(), (String) r[1], num(r[2]).longValue(),
                        dec(r[3])))
                .toList();
        List<ProductoVendido> productos = compraRepository.productosComprados(ini, fin).stream()
                .map(r -> new ProductoVendido(num(r[0]).longValue(), (String) r[1], (UnidadMedida) r[2],
                        dec(r[3]), dec(r[4])))
                .toList();
        long numero = porDia.stream().mapToLong(CompraPorDia::numeroCompras).sum();
        BigDecimal total = porDia.stream().map(CompraPorDia::total).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new ResumenCompras(desde, hasta, numero, total, porDia, porProveedor, productos);
    }

    public ResumenVentas resumenVentas(LocalDate desde, LocalDate hasta) {
        LocalDateTime ini = desde.atStartOfDay();
        LocalDateTime fin = hasta.plusDays(1).atStartOfDay();

        List<VentaPorDia> porDia = ventaRepository.ventasPorDia(ini, fin).stream()
                .map(r -> new VentaPorDia(aFecha(r[0]), num(r[1]).longValue(), dec(r[2])))
                .toList();
        List<VentaPorVendedor> porVendedor = ventaRepository.ventasPorVendedor(ini, fin).stream()
                .map(r -> new VentaPorVendedor(num(r[0]).longValue(), (String) r[1], num(r[2]).longValue(),
                        dec(r[3])))
                .toList();
        List<VentaPorMetodo> porMetodo = ventaRepository.ventasPorMetodoPago(ini, fin).stream()
                .map(r -> new VentaPorMetodo((MetodoPago) r[0], num(r[1]).longValue(), dec(r[2])))
                .toList();

        long numero = porDia.stream().mapToLong(VentaPorDia::numeroVentas).sum();
        BigDecimal total = porDia.stream().map(VentaPorDia::total).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal promedio = numero == 0 ? BigDecimal.ZERO
                : total.divide(BigDecimal.valueOf(numero), 2, RoundingMode.HALF_UP);

        return new ResumenVentas(desde, hasta, numero, total, promedio,
                ventaRepository.contarCanceladas(ini, fin), porDia, porVendedor, porMetodo);
    }

    public List<ProductoVendido> productosVendidos(LocalDate desde, LocalDate hasta) {
        return ventaRepository.productosVendidos(desde.atStartOfDay(), hasta.plusDays(1).atStartOfDay()).stream()
                .map(r -> new ProductoVendido(num(r[0]).longValue(), (String) r[1], (UnidadMedida) r[2],
                        dec(r[3]), dec(r[4])))
                .toList();
    }

    public ReporteInventario inventario() {
        List<Producto> productos = productoRepository.findByActivoTrueOrderByNombreAsc();
        BigDecimal costo = BigDecimal.ZERO;
        BigDecimal venta = BigDecimal.ZERO;
        long bajo = 0;
        long agotados = 0;
        for (Producto p : productos) {
            BigDecimal stock = p.getStock().max(BigDecimal.ZERO);
            costo = costo.add(stock.multiply(p.getPrecioCompra() == null ? BigDecimal.ZERO : p.getPrecioCompra()));
            venta = venta.add(stock.multiply(p.getPrecioVenta()));
            if (p.isBajoStock()) {
                bajo++;
            }
            if (p.getStock().signum() <= 0) {
                agotados++;
            }
        }
        return new ReporteInventario(productos.size(), bajo, agotados, costo.setScale(2, RoundingMode.HALF_UP),
                venta.setScale(2, RoundingMode.HALF_UP), productos.stream().map(ProductoDto::from).toList());
    }

    // --- conversiones de resultados de consultas agregadas ---

    private static Number num(Object o) {
        return o == null ? 0 : (Number) o;
    }

    private static BigDecimal dec(Object o) {
        if (o == null) {
            return BigDecimal.ZERO;
        }
        if (o instanceof BigDecimal b) {
            return b;
        }
        return new BigDecimal(o.toString());
    }

    private static LocalDate aFecha(Object o) {
        if (o instanceof LocalDate d) {
            return d;
        }
        if (o instanceof java.sql.Date d) {
            return d.toLocalDate();
        }
        if (o instanceof LocalDateTime dt) {
            return dt.toLocalDate();
        }
        return LocalDate.parse(o.toString().substring(0, 10));
    }
}
