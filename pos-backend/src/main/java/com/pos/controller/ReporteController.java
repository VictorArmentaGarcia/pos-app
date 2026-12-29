package com.pos.controller;

import com.pos.dto.PageDto;
import com.pos.dto.ProductoDtos.MovimientoDto;
import com.pos.dto.ReporteDtos.*;
import com.pos.exception.BusinessException;
import com.pos.service.InventarioService;
import com.pos.service.ProductoService;
import com.pos.service.ReporteService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Reportes (solo ADMIN, ver SecurityConfig). Fechas en formato yyyy-MM-dd. */
@RestController
@RequestMapping("/api/reportes")
public class ReporteController {

    private final ReporteService reporteService;
    private final ProductoService productoService;
    private final InventarioService inventarioService;

    public ReporteController(ReporteService reporteService, ProductoService productoService,
                             InventarioService inventarioService) {
        this.reporteService = reporteService;
        this.productoService = productoService;
        this.inventarioService = inventarioService;
    }

    @GetMapping("/ventas")
    public ResumenVentas ventas(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        LocalDate[] r = rango(desde, hasta);
        return reporteService.resumenVentas(r[0], r[1]);
    }
    
    @GetMapping("/compras")
    public ResumenCompras compras(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        LocalDate[] r = rango(desde, hasta);
        return reporteService.resumenCompras(r[0], r[1]);
    }

    @GetMapping("/productos-vendidos")
    public List<ProductoVendido> productosVendidos(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        LocalDate[] r = rango(desde, hasta);
        return reporteService.productosVendidos(r[0], r[1]);
    }

    @GetMapping("/inventario")
    public ReporteInventario inventario() {
        return reporteService.inventario();
    }

    @GetMapping("/bajo-stock")
    public AlertaStock bajoStock() {
        return productoService.alertasStock();
    }

    @GetMapping("/movimientos")
    public PageDto<MovimientoDto> movimientos(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size) {
        LocalDate[] r = rango(desde, hasta);
        return inventarioService.porFechas(r[0], r[1], Math.max(page, 0), Math.min(Math.max(size, 1), 500));
    }

    private static LocalDate[] rango(LocalDate desde, LocalDate hasta) {
        LocalDate hoy = LocalDate.now();
        LocalDate d = desde == null ? hoy : desde;
        LocalDate h = hasta == null ? (desde == null ? hoy : desde) : hasta;
        if (h.isBefore(d)) {
            throw new BusinessException("La fecha final no puede ser anterior a la inicial");
        }
        return new LocalDate[]{d, h};
    }
}
