package com.pos.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CodigoBarrasServiceTest {

    @Test
    void calculaDigitoVerificadorEan13() {
        // Ejemplos conocidos
        assertEquals("7501055300075", CodigoBarrasService.ean13("750105530007"));
        assertEquals("4006381333931", CodigoBarrasService.ean13("400638133393"));
        assertEquals("2000000000015", CodigoBarrasService.ean13("200000000001"));
    }
}
