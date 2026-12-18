package com.pos.service;

import com.pos.entity.Secuencia;
import com.pos.repository.SecuenciaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Consecutivos seguros aunque vendan varias cajas/celulares al mismo tiempo:
 * la fila se bloquea hasta que termina la transacción (si la venta falla, el
 * consecutivo se revierte y no quedan huecos en los folios).
 */
@Service
public class SecuenciaService {

    private final SecuenciaRepository repository;

    public SecuenciaService(SecuenciaRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public long siguiente(String nombre) {
        Secuencia s = repository.findForUpdate(nombre)
                .orElseGet(() -> repository.saveAndFlush(new Secuencia(nombre, 0)));
        s.setValor(s.getValor() + 1);
        return s.getValor();
    }
}
