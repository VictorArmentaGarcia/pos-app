package com.pos.service;

import com.pos.config.NegocioProperties;
import com.pos.dto.PageDto;
import com.pos.dto.VentaDtos.*;
import com.pos.entity.*;
import com.pos.exception.BusinessException;
import com.pos.exception.NotFoundException;
import com.pos.repository.ProductoRepository;
import com.pos.repository.VentaRepository;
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
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class VentaService {

    private final VentaRepository ventaRepository;
    private final ProductoRepository productoRepository;
    private final InventarioService inventarioService;
    private final SecuenciaService secuenciaService;
    private final NegocioProperties negocio;
    private final boolean permitirStockNegativo;

    public VentaService(VentaRepository ventaRepository, ProductoRepository productoRepository,
                        InventarioService inventarioService, SecuenciaService secuenciaService,
                        NegocioProperties negocio,
                        @Value("${app.ventas.permitir-stock-negativo:false}") boolean permitirStockNegativo) {
        this.ventaRepository = ventaRepository;
        this.productoRepository = productoRepository;
        this.inventarioService = inventarioService;
        this.secuenciaService = secuenciaService;
        this.negocio = negocio;
        this.permitirStockNegativo = permitirStockNegativo;
    }

    @Transactional
    public VentaDto crear(VentaRequest req, Usuario vendedor) {
        // Agrupa renglones repetidos y ordena por id (evita bloqueos cruzados entre cajas).
        Map<Long, BigDecimal> cantidades = new TreeMap<>();
        for (ItemVentaRequest item : req.items()) {
            cantidades.merge(item.productoId(), item.cantidad(), BigDecimal::add);
        }

        String folio = String.format("V-%08d", secuenciaService.siguiente(Secuencia.FOLIO_VENTA));

        Venta venta = new Venta();
        venta.setFolio(folio);
        venta.setFecha(LocalDateTime.now());
        venta.setVendedor(vendedor);
        venta.setMetodoPago(req.metodoPago());

        BigDecimal suma = BigDecimal.ZERO;
        for (Map.Entry<Long, BigDecimal> e : cantidades.entrySet()) {
            Producto p = productoRepository.findByIdForUpdate(e.getKey())
                    .orElseThrow(() -> new NotFoundException("Producto " + e.getKey() + " no encontrado"));
            if (!p.isActivo()) {
                throw new BusinessException("El producto " + p.getNombre() + " está dado de baja");
            }
            BigDecimal cantidad = e.getValue().setScale(3, RoundingMode.HALF_UP);
            ProductoService.validarCantidad(p.getUnidadMedida(), cantidad, "La cantidad de " + p.getNombre());
            if (!permitirStockNegativo && p.getStock().compareTo(cantidad) < 0) {
                throw new BusinessException("Stock insuficiente de " + p.getNombre() + ". Disponible: "
                        + p.getStock().stripTrailingZeros().toPlainString());
            }

            BigDecimal importe = p.getPrecioVenta().multiply(cantidad).setScale(2, RoundingMode.HALF_UP);
            DetalleVenta d = new DetalleVenta();
            d.setProducto(p);
            d.setCodigoBarras(p.getCodigoBarras());
            d.setNombreProducto(p.getNombre());
            d.setUnidadMedida(p.getUnidadMedida());
            d.setCantidad(cantidad);
            d.setPrecioUnitario(p.getPrecioVenta());
            d.setImporte(importe);
            venta.agregarDetalle(d);
            suma = suma.add(importe);
        }

        BigDecimal descuento = req.descuento() == null ? BigDecimal.ZERO
                : req.descuento().setScale(2, RoundingMode.HALF_UP);
        if (descuento.compareTo(suma) > 0) {
            throw new BusinessException("El descuento no puede ser mayor al importe de la venta");
        }
        BigDecimal total = suma.subtract(descuento);
        BigDecimal tasa = negocio.tasaIva();
        BigDecimal subtotal = tasa.signum() > 0
                ? total.divide(BigDecimal.ONE.add(tasa), 2, RoundingMode.HALF_UP)
                : total;
        venta.setDescuento(descuento);
        venta.setTotal(total);
        venta.setSubtotal(subtotal);
        venta.setImpuestos(total.subtract(subtotal));

        if (req.metodoPago() == MetodoPago.EFECTIVO) {
            BigDecimal recibido = req.montoRecibido() == null ? total : req.montoRecibido();
            if (recibido.compareTo(total) < 0) {
                throw new BusinessException("El monto recibido es menor al total");
            }
            venta.setMontoRecibido(recibido.setScale(2, RoundingMode.HALF_UP));
            venta.setCambio(recibido.subtract(total).setScale(2, RoundingMode.HALF_UP));
        } else {
            venta.setMontoRecibido(total);
            venta.setCambio(BigDecimal.ZERO);
        }

        venta = ventaRepository.save(venta);

        for (DetalleVenta d : venta.getDetalles()) {
            inventarioService.registrar(d.getProducto(), TipoMovimiento.SALIDA_VENTA, d.getCantidad().negate(),
                    folio, null, vendedor);
        }
        return VentaDto.from(venta, true);
    }

    @Transactional(readOnly = true)
    public VentaDto obtener(Long id, Usuario solicitante) {
        Venta v = ventaRepository.findWithDetallesById(id)
                .orElseThrow(() -> new NotFoundException("Venta no encontrada"));
        verificarAcceso(v, solicitante);
        return VentaDto.from(v, true);
    }

    @Transactional(readOnly = true)
    public VentaDto obtenerPorFolio(String folio, Usuario solicitante) {
        Venta v = ventaRepository.findWithDetallesByFolio(folio.trim().toUpperCase())
                .orElseThrow(() -> new NotFoundException("No existe la venta con folio " + folio));
        verificarAcceso(v, solicitante);
        return VentaDto.from(v, true);
    }

    /** Un vendedor solo ve sus ventas; el administrador ve todas. */
    @Transactional(readOnly = true)
    public PageDto<VentaDto> listar(LocalDate desde, LocalDate hasta, Long vendedorId, EstadoVenta estado,
                                    String folio, Usuario solicitante, int page, int size) {
        Long filtroVendedor = solicitante.getRol() == Rol.ADMIN ? vendedorId : solicitante.getId();
        Specification<Venta> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (desde != null) {
                ps.add(cb.greaterThanOrEqualTo(root.get("fecha"), desde.atStartOfDay()));
            }
            if (hasta != null) {
                ps.add(cb.lessThan(root.get("fecha"), hasta.plusDays(1).atStartOfDay()));
            }
            if (filtroVendedor != null) {
                ps.add(cb.equal(root.get("vendedor").get("id"), filtroVendedor));
            }
            if (estado != null) {
                ps.add(cb.equal(root.get("estado"), estado));
            }
            if (folio != null && !folio.isBlank()) {
                ps.add(cb.like(cb.upper(root.get("folio")), "%" + folio.trim().toUpperCase() + "%"));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
        return PageDto.of(ventaRepository.findAll(spec, PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "fecha", "id"))), v -> VentaDto.from(v, false));
    }

    /** Cancela la venta y regresa los productos al almacén. */
    @Transactional
    public VentaDto cancelar(Long id, String motivo, Usuario usuario) {
        Venta v = ventaRepository.findWithDetallesById(id)
                .orElseThrow(() -> new NotFoundException("Venta no encontrada"));
        if (v.getEstado() == EstadoVenta.CANCELADA) {
            throw new BusinessException("La venta ya está cancelada");
        }
        v.setEstado(EstadoVenta.CANCELADA);
        v.setMotivoCancelacion(motivo);
        v.setFechaCancelacion(LocalDateTime.now());
        v.setCanceladaPor(usuario);
        v.getDetalles().stream()
                .sorted((a, b) -> a.getProducto().getId().compareTo(b.getProducto().getId()))
                .forEach(d -> {
                    Producto p = productoRepository.findByIdForUpdate(d.getProducto().getId()).orElseThrow();
                    inventarioService.registrar(p, TipoMovimiento.CANCELACION_VENTA, d.getCantidad(),
                            v.getFolio(), "Cancelación: " + motivo, usuario);
                });
        return VentaDto.from(v, true);
    }

    private void verificarAcceso(Venta v, Usuario solicitante) {
        if (solicitante.getRol() != Rol.ADMIN && !v.getVendedor().getId().equals(solicitante.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("Venta de otro vendedor");
        }
    }
}
