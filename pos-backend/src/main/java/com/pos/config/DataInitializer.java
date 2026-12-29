package com.pos.config;

import com.pos.entity.Rol;
import com.pos.entity.Secuencia;
import com.pos.entity.Usuario;
import com.pos.repository.SecuenciaRepository;
import com.pos.repository.UsuarioRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Crea el administrador inicial y los contadores la primera vez que arranca. */
@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UsuarioRepository usuarioRepository;
    private final SecuenciaRepository secuenciaRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.username}")
    private String adminUser;
    @Value("${app.admin.password}")
    private String adminPassword;
    @Value("${app.admin.nombre}")
    private String adminNombre;

    public DataInitializer(UsuarioRepository usuarioRepository, SecuenciaRepository secuenciaRepository,
                           PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.secuenciaRepository = secuenciaRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        for (String nombre : new String[]{Secuencia.FOLIO_VENTA, Secuencia.CODIGO_INTERNO, Secuencia.FOLIO_COMPRA}) {
            if (!secuenciaRepository.existsById(nombre)) {
                secuenciaRepository.save(new Secuencia(nombre, 0));
            }
        }
        if (usuarioRepository.count() == 0) {
            Usuario admin = new Usuario();
            admin.setUsername(adminUser.toLowerCase());
            admin.setPassword(passwordEncoder.encode(adminPassword));
            admin.setNombreCompleto(adminNombre);
            admin.setRol(Rol.ADMIN);
            admin.setActivo(true);
            usuarioRepository.save(admin);
            log.warn("Usuario administrador inicial creado: '{}'. Cambia su contraseña después del primer ingreso.",
                    adminUser);
        }
    }
}
