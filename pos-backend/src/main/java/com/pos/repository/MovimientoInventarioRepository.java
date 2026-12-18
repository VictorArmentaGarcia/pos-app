package com.pos.repository;

import com.pos.entity.MovimientoInventario;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;

public interface MovimientoInventarioRepository extends JpaRepository<MovimientoInventario, Long> {

    @EntityGraph(attributePaths = {"producto", "usuario"})
    Page<MovimientoInventario> findByFechaGreaterThanEqualAndFechaLessThanOrderByFechaDescIdDesc(
            LocalDateTime desde, LocalDateTime hasta, Pageable pageable);

    @EntityGraph(attributePaths = {"producto", "usuario"})
    Page<MovimientoInventario> findByProductoIdOrderByFechaDescIdDesc(Long productoId, Pageable pageable);
}
