package com.pos.service;

import com.pos.dto.PageDto;
import com.pos.dto.ProductoDtos.MovimientoDto;
import com.pos.entity.MovimientoInventario;
import com.pos.entity.Producto;
import com.pos.entity.TipoMovimiento;
import com.pos.entity.Usuario;
import com.pos.repository.MovimientoInventarioRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

@Service
public class InventarioService {

    private final MovimientoInventarioRepository movimientoRepository;

    public InventarioService(MovimientoInventarioRepository movimientoRepository) {
        this.movimientoRepository = movimientoRepository;
    }

    /**
     * Aplica un cambio de stock al producto (ya administrado por JPA) y lo
     * registra en el kardex.
     *
     * @param delta positivo = entrada, negativo = salida
     */
    @Transactional
    public MovimientoInventario registrar(Producto producto, TipoMovimiento tipo, BigDecimal delta,
                                          String referencia, String nota, Usuario usuario) {
        BigDecimal anterior = producto.getStock() == null ? BigDecimal.ZERO : producto.getStock();
        BigDecimal nuevo = anterior.add(delta);
        producto.setStock(nuevo);

        MovimientoInventario m = new MovimientoInventario();
        m.setProducto(producto);
        m.setTipo(tipo);
        m.setCantidad(delta);
        m.setStockAnterior(anterior);
        m.setStockNuevo(nuevo);
        m.setReferencia(referencia);
        m.setNota(nota);
        m.setUsuario(usuario);
        return movimientoRepository.save(m);
    }

    @Transactional(readOnly = true)
    public PageDto<MovimientoDto> porFechas(LocalDate desde, LocalDate hasta, int page, int size) {
        return PageDto.of(movimientoRepository.findByFechaGreaterThanEqualAndFechaLessThanOrderByFechaDescIdDesc(
                desde.atStartOfDay(), hasta.plusDays(1).atStartOfDay(), PageRequest.of(page, size)),
                MovimientoDto::from);
    }

    @Transactional(readOnly = true)
    public PageDto<MovimientoDto> porProducto(Long productoId, int page, int size) {
        return PageDto.of(movimientoRepository.findByProductoIdOrderByFechaDescIdDesc(productoId,
                PageRequest.of(page, size)), MovimientoDto::from);
    }
}
