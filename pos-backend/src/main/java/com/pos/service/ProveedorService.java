package com.pos.service;

import com.pos.dto.ProveedorDtos.ProveedorDto;
import com.pos.dto.ProveedorDtos.ProveedorRequest;
import com.pos.entity.Proveedor;
import com.pos.exception.BusinessException;
import com.pos.exception.NotFoundException;
import com.pos.repository.ProveedorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ProveedorService {

    private final ProveedorRepository repository;

    public ProveedorService(ProveedorRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<ProveedorDto> listar(String q, boolean incluirInactivos) {
        return repository.buscar(q == null ? "" : q.trim(), incluirInactivos).stream()
                .map(ProveedorDto::from).toList();
    }

    @Transactional(readOnly = true)
    public ProveedorDto obtener(Long id) {
        return ProveedorDto.from(buscar(id));
    }

    @Transactional
    public ProveedorDto crear(ProveedorRequest req) {
        Proveedor p = new Proveedor();
        copiar(req, p);
        validarRfc(p.getRfc(), null);
        return ProveedorDto.from(repository.save(p));
    }

    @Transactional
    public ProveedorDto actualizar(Long id, ProveedorRequest req) {
        Proveedor p = buscar(id);
        copiar(req, p);
        validarRfc(p.getRfc(), id);
        return ProveedorDto.from(p);
    }

    @Transactional
    public ProveedorDto cambiarEstado(Long id, boolean activo) {
        Proveedor p = buscar(id);
        p.setActivo(activo);
        return ProveedorDto.from(p);
    }

    /** Uso interno: valida que exista y esté activo. */
    @Transactional(readOnly = true)
    public Proveedor buscarActivo(Long id) {
        Proveedor p = buscar(id);
        if (!p.isActivo()) {
            throw new BusinessException("El proveedor " + p.getNombre() + " está dado de baja");
        }
        return p;
    }

    private Proveedor buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("Proveedor no encontrado"));
    }

    private void validarRfc(String rfc, Long idActual) {
        if (rfc == null) {
            return;
        }
        repository.findByRfcIgnoreCase(rfc).ifPresent(otro -> {
            if (!otro.getId().equals(idActual)) {
                throw new BusinessException("Ya existe un proveedor con el RFC " + rfc + ": " + otro.getNombre());
            }
        });
    }

    private static String limpio(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static void copiar(ProveedorRequest r, Proveedor p) {
        p.setNombre(r.nombre().trim());
        p.setRazonSocial(limpio(r.razonSocial()));
        String rfc = limpio(r.rfc());
        p.setRfc(rfc == null ? null : rfc.toUpperCase());
        p.setContacto(limpio(r.contacto()));
        p.setTelefono(limpio(r.telefono()));
        p.setEmail(limpio(r.email()));
        p.setDireccion(limpio(r.direccion()));
        p.setDiasCredito(r.diasCredito() == null ? 0 : r.diasCredito());
        p.setNotas(limpio(r.notas()));
    }
}
