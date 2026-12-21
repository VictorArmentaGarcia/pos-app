package com.pos.repository;

import com.pos.entity.Producto;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductoRepository extends JpaRepository<Producto, Long>, JpaSpecificationExecutor<Producto> {

    Optional<Producto> findByCodigoBarras(String codigoBarras);

    boolean existsByCodigoBarras(String codigoBarras);

    /** Bloquea la fila del producto para descontar stock sin conflictos entre cajas. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Producto p where p.id = :id")
    Optional<Producto> findByIdForUpdate(@Param("id") Long id);

    Optional<Producto> findByCodigoIgnoreCase(String codigo);    
    
    @Query("select p from Producto p where p.activo = true and p.stock <= p.stockMinimo order by p.stock asc, p.nombre asc")
    List<Producto> findBajoStock();

    @Query("select count(p) from Producto p where p.activo = true and p.stock <= p.stockMinimo")
    long countBajoStock();

    List<Producto> findByActivoTrueOrderByNombreAsc();
}
