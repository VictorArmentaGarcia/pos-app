package com.pos.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.pos.dto.PageDto;
import com.pos.dto.ProductoDtos.AjusteStockRequest;
import com.pos.dto.ProductoDtos.EntradaStockRequest;
import com.pos.dto.ProductoDtos.ProductoDto;
import com.pos.dto.ProductoDtos.ProductoRequest;
import com.pos.dto.ReporteDtos.AlertaStock;
import com.pos.entity.EstadoFisico;
import com.pos.entity.Producto;
import com.pos.entity.Proveedor;
import com.pos.entity.TipoMovimiento;
import com.pos.entity.TipoProducto;
import com.pos.entity.UnidadMedida;
import com.pos.entity.Usuario;
import com.pos.exception.BusinessException;
import com.pos.exception.NotFoundException;
import com.pos.repository.ProductoRepository;
import com.pos.repository.ProveedorRepository;

import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.criteria.Predicate;

@Service
public class ProductoService {

    private final ProductoRepository productoRepository;
    private final InventarioService inventarioService;
    private final CodigoBarrasService codigoBarrasService;
    private final ProveedorRepository proveedorRepository;
    
    public ProductoService(ProductoRepository productoRepository, InventarioService inventarioService,
                           CodigoBarrasService codigoBarrasService, ProveedorRepository proveedorRepository) {
        this.productoRepository = productoRepository;
        this.inventarioService = inventarioService;
        this.codigoBarrasService = codigoBarrasService;
        this.proveedorRepository = proveedorRepository;
    }

    @Transactional(readOnly = true)
    public PageDto<ProductoDto> listar(String q, TipoProducto tipo, boolean soloBajoStock,
                                       boolean incluirInactivos, int page, int size) {
        Specification<Producto> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (!incluirInactivos) {
                ps.add(cb.isTrue(root.get("activo")));
            }
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase() + "%";
                ps.add(cb.or(
                        cb.like(cb.lower(root.get("nombre")), like),
                        cb.like(cb.lower(root.get("codigoBarras")), like),
                        cb.like(cb.lower(root.get("codigo")), like),
                        cb.like(cb.lower(root.get("categoria")), like)));
            }
            if (tipo != null) {
                ps.add(cb.equal(root.get("tipo"), tipo));
            }
            if (soloBajoStock) {
                ps.add(cb.lessThanOrEqualTo(root.<BigDecimal>get("stock"), root.<BigDecimal>get("stockMinimo")));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
        return PageDto.of(productoRepository.findAll(spec, PageRequest.of(page, size, Sort.by("nombre"))),
                ProductoDto::from);
    }

    @Transactional(readOnly = true)
    public ProductoDto obtener(Long id) {
        return ProductoDto.from(buscar(id));
    }

    @Transactional(readOnly = true)
    public ProductoDto buscarPorCodigo(String codigo) {
    	if(productoRepository.equals(productoRepository.existsByCodigoBarras(codigo))) {
            Producto p = productoRepository.findByCodigoBarras(codigo.trim())
                    .filter(Producto::isActivo)
                    .orElseThrow(() -> new NotFoundException("No existe un producto con el código " + codigo));
            return ProductoDto.from(p);    		
    	}

        Producto p = productoRepository.findByCodigoIgnoreCase(codigo.trim())
                .filter(Producto::isActivo)
                .orElseThrow(() -> new NotFoundException("No existe un producto con el código " + codigo));
        return ProductoDto.from(p);  
    	
    }

    @Transactional
    public ProductoDto crear(ProductoRequest req, Usuario usuario) {
        String codigo = normalizarCodigo(req.codigoBarras());
        validar(req, codigo, null);

        Producto p = new Producto();
        copiar(req, codigo, p);
        p.setStock(BigDecimal.ZERO);
        p = productoRepository.save(p);

        if (codigo == null && req.generarCodigo()) {
            codigoBarrasService.generarParaProducto(p, req.formatoCodigo(), usuario);
        } else {
            codigoBarrasService.vincularSiExiste(p);
        }

        BigDecimal inicial = req.stockInicial() == null ? BigDecimal.ZERO : req.stockInicial();
        if (inicial.signum() > 0) {
            inventarioService.registrar(p, TipoMovimiento.ALTA_INICIAL, inicial, null, "Stock inicial", usuario);
        }
        return ProductoDto.from(p);
    }

    @Transactional
    public ProductoDto actualizar(Long id, ProductoRequest req, Usuario usuario) {
        Producto p = buscar(id);
        String codigo = normalizarCodigo(req.codigoBarras());
        validar(req, codigo, id);
        copiar(req, codigo, p);
        if (codigo == null && req.generarCodigo()) {
            codigoBarrasService.generarParaProducto(p, req.formatoCodigo(), usuario);
        } else {
            codigoBarrasService.vincularSiExiste(p);
        }
        return ProductoDto.from(p);
    }

    @Transactional
    public void cambiarEstado(Long id, boolean activo) {
        buscar(id).setActivo(activo);
    }

    @Transactional
    public ProductoDto entrada(Long id, EntradaStockRequest req, Usuario usuario) {
        Producto p = productoRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new NotFoundException("Producto no encontrado"));
        validarCantidad(p.getUnidadMedida(), req.cantidad(), "La cantidad");
        inventarioService.registrar(p, TipoMovimiento.ENTRADA, req.cantidad(), null, req.nota(), usuario);
        return ProductoDto.from(p);
    }

    @Transactional
    public ProductoDto ajuste(Long id, AjusteStockRequest req, Usuario usuario) {
        Producto p = productoRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new NotFoundException("Producto no encontrado"));
        validarCantidad(p.getUnidadMedida(), req.nuevoStock(), "El stock");
        BigDecimal delta = req.nuevoStock().subtract(p.getStock());
        if (delta.signum() != 0) {
            inventarioService.registrar(p, TipoMovimiento.AJUSTE, delta, null, req.nota(), usuario);
        }
        return ProductoDto.from(p);
    }

    @Transactional(readOnly = true)
    public AlertaStock alertasStock() {
        List<ProductoDto> lista = productoRepository.findBajoStock().stream().map(ProductoDto::from).toList();
        return new AlertaStock(lista.size(), lista);
    }

    // ---------------------------------------------------------------------

    private Producto buscar(Long id) {
        return productoRepository.findById(id).orElseThrow(() -> new NotFoundException("Producto no encontrado"));
    }

    private static String normalizarCodigo(String codigo) {
        return (codigo == null || codigo.isBlank()) ? null : codigo.trim();
    }

    private void copiar(ProductoRequest req, String codigo, Producto p) {
        p.setCodigoBarras(codigo);
        p.setCodigo(req.codigo());
        p.setNombre(req.nombre().trim());
        p.setDescripcion(req.descripcion());
        p.setCategoria(req.categoria() == null || req.categoria().isBlank() ? null : req.categoria().trim());
        p.setTipo(req.tipo());
        p.setEstadoFisico(req.estadoFisico());
        p.setUnidadMedida(req.unidadMedida());
        p.setPrecioCompra(req.precioCompra() == null ? BigDecimal.ZERO : req.precioCompra());
        p.setPrecioVenta(req.precioVenta());
        p.setStockMinimo(req.stockMinimo() == null ? BigDecimal.ZERO : req.stockMinimo());
        p.setProveedorPrincipalId(req.proveedorPrincipalId());
        p.setProveedorPrincipal(null);
        
        if (p.getProveedorPrincipalId() != null) {
            Proveedor proveedor = proveedorRepository.findById(p.getProveedorPrincipalId())
                    .orElseThrow(() -> new EntityNotFoundException("Proveedor no encontrado"));
            p.setProveedorPrincipal(proveedor);
        }
    }

    /** Reglas de negocio según el tipo de producto. */
    private void validar(ProductoRequest req, String codigo, Long idActual) {
        switch (req.tipo()) {
            case CON_CODIGO_BARRAS -> {
                if (codigo == null) {
                    throw new BusinessException("Los productos contables con código de barras requieren el código");
                }
                if (req.unidadMedida() != UnidadMedida.PIEZA) {
                    throw new BusinessException("Los productos con código de barras se venden por PIEZA");
                }
            }
            case A_GRANEL -> {
                if (req.unidadMedida() == UnidadMedida.PIEZA) {
                    throw new BusinessException("Los productos a granel se venden por KILOGRAMO (sólidos) o LITRO (líquidos)");
                }
            }
            case SIN_CODIGO -> {
                // Puede tener código generado o ninguno (se busca por nombre en la venta).
            }
        }
        if (req.estadoFisico() == EstadoFisico.SOLIDO && req.unidadMedida() == UnidadMedida.LITRO) {
            throw new BusinessException("Un producto sólido no puede medirse en litros");
        }
        if (req.estadoFisico() == EstadoFisico.LIQUIDO && req.unidadMedida() == UnidadMedida.KILOGRAMO) {
            throw new BusinessException("Un producto líquido no puede medirse en kilogramos");
        }
        if (req.stockInicial() != null) {
            validarCantidad(req.unidadMedida(), req.stockInicial(), "El stock inicial");
        }
        if (req.stockMinimo() != null) {
            validarCantidad(req.unidadMedida(), req.stockMinimo(), "El stock mínimo");
        }
        if (codigo != null) {
            productoRepository.findByCodigoBarras(codigo).ifPresent(otro -> {
                if (!otro.getId().equals(idActual)) {
                    throw new BusinessException("El código " + codigo + " ya pertenece a " + otro.getNombre());
                }
            });
        }
    }

    static void validarCantidad(UnidadMedida unidad, BigDecimal cantidad, String campo) {
        if (cantidad == null) {
            return;
        }
        if (!unidad.admiteDecimales() && cantidad.stripTrailingZeros().scale() > 0) {
            throw new BusinessException(campo + " debe ser un número entero (se maneja por pieza)");
        }
        if (cantidad.scale() > 3 && cantidad.stripTrailingZeros().scale() > 3) {
            throw new BusinessException(campo + " admite máximo 3 decimales");
        }
    }
}
