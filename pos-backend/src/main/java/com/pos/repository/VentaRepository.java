package com.pos.repository;

import com.pos.entity.Venta;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VentaRepository extends JpaRepository<Venta, Long>, JpaSpecificationExecutor<Venta> {

    @EntityGraph(attributePaths = {"vendedor", "detalles"})
    Optional<Venta> findWithDetallesById(Long id);

    @EntityGraph(attributePaths = {"vendedor", "detalles"})
    Optional<Venta> findWithDetallesByFolio(String folio);

    /** [dia, numVentas, total] */
    @Query(value = """
            select cast(v.fecha as date) as dia, count(*) as num, coalesce(sum(v.total), 0) as total
            from ventas v
            where v.estado = 'COMPLETADA' and v.fecha >= :desde and v.fecha < :hasta
            group by cast(v.fecha as date)
            order by dia
            """, nativeQuery = true)
    List<Object[]> ventasPorDia(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    /** [vendedorId, nombre, numVentas, total] */
    @Query("""
            select v.vendedor.id, v.vendedor.nombreCompleto, count(v), coalesce(sum(v.total), 0)
            from Venta v
            where v.estado = com.pos.entity.EstadoVenta.COMPLETADA and v.fecha >= :desde and v.fecha < :hasta
            group by v.vendedor.id, v.vendedor.nombreCompleto
            order by coalesce(sum(v.total), 0) desc
            """)
    List<Object[]> ventasPorVendedor(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    /** [metodoPago, numVentas, total] */
    @Query("""
            select v.metodoPago, count(v), coalesce(sum(v.total), 0)
            from Venta v
            where v.estado = com.pos.entity.EstadoVenta.COMPLETADA and v.fecha >= :desde and v.fecha < :hasta
            group by v.metodoPago
            """)
    List<Object[]> ventasPorMetodoPago(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    @Query("""
            select count(v) from Venta v
            where v.estado = com.pos.entity.EstadoVenta.CANCELADA and v.fecha >= :desde and v.fecha < :hasta
            """)
    long contarCanceladas(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    /** [productoId, nombre, unidad, cantidad, importe] */
    @Query("""
            select d.producto.id, d.nombreProducto, d.unidadMedida, sum(d.cantidad), sum(d.importe)
            from DetalleVenta d
            where d.venta.estado = com.pos.entity.EstadoVenta.COMPLETADA
              and d.venta.fecha >= :desde and d.venta.fecha < :hasta
            group by d.producto.id, d.nombreProducto, d.unidadMedida
            order by sum(d.importe) desc
            """)
    List<Object[]> productosVendidos(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);
}
