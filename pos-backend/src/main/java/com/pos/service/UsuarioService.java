package com.pos.service;

import com.pos.dto.UsuarioDtos.UsuarioDto;
import com.pos.dto.UsuarioDtos.UsuarioRequest;
import com.pos.entity.Rol;
import com.pos.entity.Usuario;
import com.pos.exception.BusinessException;
import com.pos.exception.NotFoundException;
import com.pos.repository.UsuarioRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    public UsuarioService(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<UsuarioDto> listar() {
        return usuarioRepository.findAllByOrderByNombreCompletoAsc().stream().map(UsuarioDto::from).toList();
    }

    @Transactional
    public UsuarioDto crear(UsuarioRequest req) {
        if (usuarioRepository.existsByUsernameIgnoreCase(req.username())) {
            throw new BusinessException("El usuario '" + req.username() + "' ya existe");
        }
        validarPassword(req.password());
        Usuario u = new Usuario();
        u.setUsername(req.username().trim().toLowerCase());
        u.setPassword(passwordEncoder.encode(req.password()));
        u.setNombreCompleto(req.nombreCompleto().trim());
        u.setRol(req.rol());
        u.setActivo(req.activo() == null || req.activo());
        return UsuarioDto.from(usuarioRepository.save(u));
    }

    @Transactional
    public UsuarioDto actualizar(Long id, UsuarioRequest req, Usuario actual) {
        Usuario u = buscar(id);
        usuarioRepository.findByUsernameIgnoreCase(req.username()).ifPresent(otro -> {
            if (!otro.getId().equals(id)) {
                throw new BusinessException("El usuario '" + req.username() + "' ya existe");
            }
        });
        boolean activo = req.activo() == null ? u.isActivo() : req.activo();
        if (u.getId().equals(actual.getId()) && (!activo || req.rol() != Rol.ADMIN)) {
            throw new BusinessException("No puedes desactivarte ni quitarte el rol de administrador a ti mismo");
        }
        if (u.getRol() == Rol.ADMIN && (req.rol() != Rol.ADMIN || !activo)) {
            verificarQueQuedeOtroAdmin(u.getId());
        }
        u.setUsername(req.username().trim().toLowerCase());
        u.setNombreCompleto(req.nombreCompleto().trim());
        u.setRol(req.rol());
        u.setActivo(activo);
        if (req.password() != null && !req.password().isBlank()) {
            validarPassword(req.password());
            u.setPassword(passwordEncoder.encode(req.password()));
        }
        return UsuarioDto.from(u);
    }

    @Transactional
    public UsuarioDto cambiarEstado(Long id, boolean activo, Usuario actual) {
        Usuario u = buscar(id);
        if (u.getId().equals(actual.getId()) && !activo) {
            throw new BusinessException("No puedes desactivar tu propio usuario");
        }
        if (!activo && u.getRol() == Rol.ADMIN) {
            verificarQueQuedeOtroAdmin(u.getId());
        }
        u.setActivo(activo);
        return UsuarioDto.from(u);
    }

    @Transactional
    public void cambiarPassword(Long id, String password) {
        validarPassword(password);
        buscar(id).setPassword(passwordEncoder.encode(password));
    }

    private void verificarQueQuedeOtroAdmin(Long excluirId) {
        boolean hayOtro = usuarioRepository.findAll().stream()
                .anyMatch(x -> !x.getId().equals(excluirId) && x.isActivo() && x.getRol() == Rol.ADMIN);
        if (!hayOtro) {
            throw new BusinessException("Debe quedar al menos un administrador activo");
        }
    }

    private static void validarPassword(String password) {
        if (password == null || password.length() < 6) {
            throw new BusinessException("La contraseña debe tener al menos 6 caracteres");
        }
    }

    private Usuario buscar(Long id) {
        return usuarioRepository.findById(id).orElseThrow(() -> new NotFoundException("Usuario no encontrado"));
    }
}
