package com.pos.service;

import com.pos.config.NegocioProperties;
import com.pos.dto.CompraDtos.*;
import com.pos.dto.PageDto;
import com.pos.entity.*;
import com.pos.exception.BusinessException;
import com.pos.exception.NotFoundException;
import com.pos.repository.CompraRepository;
import com.pos.repository.ProductoRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Compras a proveedores. Registrar una compra suma existencias (movimiento
 * COMPRA en el kardex) y, opcionalmente, actualiza el costo del producto.
 * Cancelarla las resta (CANCELACION_COMPRA).
 */
@Service
public class CompraService {

    private final CompraRepository compraRepository;
    private final ProductoRepository productoRepository;
    private final ProveedorService proveedorService;
    private final InventarioService inventarioService;
    private final SecuenciaService secuenciaService;
    private final NegocioProperties negocio;
    private final boolean permitirStockNegativo;

    public CompraService(CompraRepository compraRepository, ProductoRepository productoRepository,
                         ProveedorService proveedorService, InventarioService inventarioService,
                         SecuenciaService secuenciaService, NegocioProperties negocio,
                         @Value("${app.ventas.permitir-stock-negativo:false}") boolean permitirStockNegativo) {
        this.compraRepository = compraRepository;
        this.productoRepository = productoRepository;
        this.proveedorService = proveedorService;
        this.inventarioService = inventarioService;
        this.secuenciaService = secuenciaService;
        this.negocio = negocio;
        this.permitirStockNegativo = permitirStockNegativo;
    }

    @Transactional
    public CompraDto crear(CompraRequest req, Usuario usuario) {
        Proveedor proveedor = proveedorService.buscarActivo(req.proveedorId());
        String folio = String.format("C-%08d", secuenciaService.siguiente(Secuencia.FOLIO_COMPRA));

        Compra compra = new Compra();
        compra.setFolio(folio);
        compra.setProveedor(proveedor);
        compra.setFecha(LocalDateTime.now());
        compra.setFechaFactura(req.fechaFactura());
        compra.setNumeroFactura(req.numeroFactura() == null || req.numeroFactura().isBlank()
                ? null : req.numeroFactura().trim());
        compra.setNotas(req.notas());
        compra.setUsuario(usuario);

        // Orden por id de producto para bloquear filas siempre en el mismo orden.
        List<ItemCompraRequest> items = new ArrayList<>(req.items());
        items.sort(Comparator.comparing(ItemCompraRequest::productoId));

        BigDecimal suma = BigDecimal.ZERO;
        for (ItemCompraRequest item : items) {
            Producto p = productoRepository.findByIdForUpdate(item.productoId())
                    .orElseThrow(() -> new NotFoundException("Producto " + item.productoId() + " no encontrado"));
            BigDecimal cantidad = item.cantidad().setScale(3, RoundingMode.HALF_UP);
            ProductoService.validarCantidad(p.getUnidadMedida(), cantidad, "La cantidad de " + p.getNombre());
            BigDecimal costo = item.costoUnitario().setScale(2, RoundingMode.HALF_UP);
            BigDecimal importe = costo.multiply(cantidad).setScale(2, RoundingMode.HALF_UP);

            DetalleCompra d = new DetalleCompra();
            d.setProducto(p);
            d.setNombreProducto(p.getNombre());
            d.setUnidadMedida(p.getUnidadMedida());
            d.setCantidad(cantidad);
            d.setCostoUnitario(costo);
            d.setImporte(importe);
            compra.agregarDetalle(d);
            suma = suma.add(importe);

            if (req.actualizarCosto()) {
                // Se guarda el costo sin IVA si los costos capturados lo incluyen
                p.setPrecioCompra(req.costosIncluyenIva() ? quitarIva(costo) : costo);
            }
            if (p.getProveedorPrincipal() == null) {
                p.setProveedorPrincipal(proveedor);
            }
        }

        BigDecimal tasa = negocio.tasaIva();
        if (req.costosIncluyenIva() && tasa.signum() > 0) {
            compra.setTotal(suma);
            compra.setSubtotal(quitarIva(suma));
            compra.setImpuestos(suma.subtract(compra.getSubtotal()));
        } else {
            compra.setSubtotal(suma);
            compra.setImpuestos(BigDecimal.ZERO);
            compra.setTotal(suma);
        }

        compra = compraRepository.save(compra);

        String nota = compra.getNumeroFactura() != null ? "Factura " + compra.getNumeroFactura() : null;
        for (DetalleCompra d : compra.getDetalles()) {
            inventarioService.registrar(d.getProducto(), TipoMovimiento.COMPRA, d.getCantidad(), folio, nota,
                    usuario);
        }
        return CompraDto.from(compra, true);
    }

    @Transactional(readOnly = true)
    public CompraDto obtener(Long id) {
        return CompraDto.from(compraRepository.findWithDetallesById(id)
                .orElseThrow(() -> new NotFoundException("Compra no encontrada")), true);
    }

    @Transactional(readOnly = true)
    public PageDto<CompraDto> listar(LocalDate desde, LocalDate hasta, Long proveedorId, EstadoCompra estado,
                                     String q, int page, int size) {
        Specification<Compra> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (desde != null) {
                ps.add(cb.greaterThanOrEqualTo(root.get("fecha"), desde.atStartOfDay()));
            }
            if (hasta != null) {
                ps.add(cb.lessThan(root.get("fecha"), hasta.plusDays(1).atStartOfDay()));
            }
            if (proveedorId != null) {
                ps.add(cb.equal(root.get("proveedor").get("id"), proveedorId));
            }
            if (estado != null) {
                ps.add(cb.equal(root.get("estado"), estado));
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toUpperCase() + "%";
                ps.add(cb.or(cb.like(cb.upper(root.get("folio")), like),
                        cb.like(cb.upper(root.get("numeroFactura")), like)));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
        return PageDto.of(compraRepository.findAll(spec, PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "fecha", "id"))), c -> CompraDto.from(c, false));
    }

    /** Cancela la compra y retira del almacén lo que había entrado. */
    @Transactional
    public CompraDto cancelar(Long id, String motivo, Usuario usuario) {
        Compra c = compraRepository.findWithDetallesById(id)
                .orElseThrow(() -> new NotFoundException("Compra no encontrada"));
        if (c.getEstado() == EstadoCompra.CANCELADA) {
            throw new BusinessException("La compra ya está cancelada");
        }
        List<DetalleCompra> detalles = new ArrayList<>(c.getDetalles());
        detalles.sort(Comparator.comparing(d -> d.getProducto().getId()));
        for (DetalleCompra d : detalles) {
            Producto p = productoRepository.findByIdForUpdate(d.getProducto().getId()).orElseThrow();
            if (!permitirStockNegativo && p.getStock().compareTo(d.getCantidad()) < 0) {
                throw new BusinessException("No se puede cancelar: de " + p.getNombre() + " solo quedan "
                        + p.getStock().stripTrailingZeros().toPlainString()
                        + " (ya se vendió parte de lo comprado). Usa un ajuste de inventario.");
            }
            inventarioService.registrar(p, TipoMovimiento.CANCELACION_COMPRA, d.getCantidad().negate(),
                    c.getFolio(), "Cancelación: " + motivo, usuario);
        }
        c.setEstado(EstadoCompra.CANCELADA);
        c.setMotivoCancelacion(motivo);
        c.setFechaCancelacion(LocalDateTime.now());
        return CompraDto.from(c, true);
    }

    private BigDecimal quitarIva(BigDecimal monto) {
        BigDecimal tasa = negocio.tasaIva();
        return tasa.signum() > 0 ? monto.divide(BigDecimal.ONE.add(tasa), 2, RoundingMode.HALF_UP) : monto;
    }
}
