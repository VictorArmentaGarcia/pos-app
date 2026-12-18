package com.pos.repository;

import com.pos.entity.CodigoBarras;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CodigoBarrasRepository extends JpaRepository<CodigoBarras, Long> {

    boolean existsByCodigo(String codigo);

    Optional<CodigoBarras> findByCodigo(String codigo);

    @EntityGraph(attributePaths = {"producto", "generadoPor"})
    @Query("""
            select c from CodigoBarras c
            where (:soloLibres = false or c.producto is null)
              and lower(c.codigo) like lower(concat('%', :q, '%'))
            order by c.fechaGeneracion desc, c.id desc
            """)
    Page<CodigoBarras> buscar(@Param("q") String q, @Param("soloLibres") boolean soloLibres, Pageable pageable);
}
