package com.pos.repository;

import com.pos.entity.Compra;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface CompraRepository extends JpaRepository<Compra, Long>, JpaSpecificationExecutor<Compra> {

    @EntityGraph(attributePaths = {"proveedor", "usuario", "detalles"})
    Optional<Compra> findWithDetallesById(Long id);

    /** [dia, numCompras, total] */
    @Query(value = """
            select cast(c.fecha as date) as dia, count(*) as num, coalesce(sum(c.total), 0) as total
            from compras c
            where c.estado = 'REGISTRADA' and c.fecha >= :desde and c.fecha < :hasta
            group by cast(c.fecha as date)
            order by dia
            """, nativeQuery = true)
    List<Object[]> comprasPorDia(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    /** [proveedorId, nombre, numCompras, total] */
    @Query("""
            select c.proveedor.id, c.proveedor.nombre, count(c), coalesce(sum(c.total), 0)
            from Compra c
            where c.estado = com.pos.entity.EstadoCompra.REGISTRADA and c.fecha >= :desde and c.fecha < :hasta
            group by c.proveedor.id, c.proveedor.nombre
            order by coalesce(sum(c.total), 0) desc
            """)
    List<Object[]> comprasPorProveedor(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);

    /** [productoId, nombre, unidad, cantidad, importe] */
    @Query("""
            select d.producto.id, d.nombreProducto, d.unidadMedida, sum(d.cantidad), sum(d.importe)
            from DetalleCompra d
            where d.compra.estado = com.pos.entity.EstadoCompra.REGISTRADA
              and d.compra.fecha >= :desde and d.compra.fecha < :hasta
            group by d.producto.id, d.nombreProducto, d.unidadMedida
            order by sum(d.importe) desc
            """)
    List<Object[]> productosComprados(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta);
}
