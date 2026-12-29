package com.pos.repository;

import com.pos.entity.Proveedor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProveedorRepository extends JpaRepository<Proveedor, Long> {

    boolean existsByRfcIgnoreCase(String rfc);

    java.util.Optional<Proveedor> findByRfcIgnoreCase(String rfc);

    @Query("""
            select p from Proveedor p
            where (:incluirInactivos = true or p.activo = true)
              and (lower(p.nombre) like lower(concat('%', :q, '%'))
                   or lower(coalesce(p.razonSocial, '')) like lower(concat('%', :q, '%'))
                   or lower(coalesce(p.rfc, '')) like lower(concat('%', :q, '%')))
            order by p.nombre
            """)
    List<Proveedor> buscar(@Param("q") String q, @Param("incluirInactivos") boolean incluirInactivos);
}
