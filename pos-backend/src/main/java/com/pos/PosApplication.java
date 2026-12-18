package com.pos;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

import java.util.TimeZone;

@SpringBootApplication
@ConfigurationPropertiesScan
public class PosApplication {

    public static void main(String[] args) {
        // Zona horaria para fechas de venta, folios y reportes (variable de entorno TZ).
        String zona = System.getenv().getOrDefault("TZ", "America/Mexico_City");
        TimeZone.setDefault(TimeZone.getTimeZone(zona));
        SpringApplication.run(PosApplication.class, args);
    }
}
