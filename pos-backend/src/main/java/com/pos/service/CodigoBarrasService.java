package com.pos.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.MultiFormatWriter;
import com.google.zxing.WriterException;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.pos.dto.CodigoDtos.CodigoBarrasDto;
import com.pos.dto.CodigoDtos.GenerarCodigosRequest;
import com.pos.dto.PageDto;
import com.pos.entity.*;
import com.pos.exception.BusinessException;
import com.pos.exception.NotFoundException;
import com.pos.repository.CodigoBarrasRepository;
import com.pos.repository.ProductoRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Genera, almacena y dibuja códigos de barras.
 * <ul>
 *   <li>EAN-13 con prefijo 20 (rango reservado por GS1 para uso interno de tiendas).</li>
 *   <li>CODE128 con prefijo INT.</li>
 * </ul>
 */
@Service
public class CodigoBarrasService {

    private static final String PREFIJO_EAN = "20";
    private static final String PREFIJO_CODE128 = "INT";

    private final CodigoBarrasRepository codigoRepository;
    private final ProductoRepository productoRepository;
    private final SecuenciaService secuenciaService;

    public CodigoBarrasService(CodigoBarrasRepository codigoRepository, ProductoRepository productoRepository,
                               SecuenciaService secuenciaService) {
        this.codigoRepository = codigoRepository;
        this.productoRepository = productoRepository;
        this.secuenciaService = secuenciaService;
    }

    @Transactional
    public List<CodigoBarrasDto> generar(GenerarCodigosRequest req, Usuario usuario) {
        Producto producto = null;
        if (req.productoId() != null) {
            if (req.cantidad() != 1) {
                throw new BusinessException("Para asignar a un producto genera solo 1 código");
            }
            producto = productoRepository.findById(req.productoId())
                    .orElseThrow(() -> new NotFoundException("Producto no encontrado"));
        }
        List<CodigoBarrasDto> resultado = new ArrayList<>();
        for (int i = 0; i < req.cantidad(); i++) {
            CodigoBarras c = crearRegistro(req.formato(), usuario);
            if (producto != null) {
                asignarInterno(c, producto);
            }
            resultado.add(CodigoBarrasDto.from(c));
        }
        return resultado;
    }

    /** Genera un código nuevo y lo asigna al producto (alta de productos sin código). */
    @Transactional
    public CodigoBarras generarParaProducto(Producto producto, FormatoCodigo formato, Usuario usuario) {
        CodigoBarras c = crearRegistro(formato == null ? FormatoCodigo.EAN13 : formato, usuario);
        asignarInterno(c, producto);
        return c;
    }

    @Transactional
    public CodigoBarrasDto asignar(Long codigoId, Long productoId) {
        CodigoBarras c = codigoRepository.findById(codigoId)
                .orElseThrow(() -> new NotFoundException("Código no encontrado"));
        Producto p = productoRepository.findById(productoId)
                .orElseThrow(() -> new NotFoundException("Producto no encontrado"));
        asignarInterno(c, p);
        return CodigoBarrasDto.from(c);
    }

    @Transactional
    public CodigoBarrasDto liberar(Long codigoId) {
        CodigoBarras c = codigoRepository.findById(codigoId)
                .orElseThrow(() -> new NotFoundException("Código no encontrado"));
        if (c.getProducto() != null && c.getCodigo().equals(c.getProducto().getCodigoBarras())) {
            c.getProducto().setCodigoBarras(null);
        }
        c.setProducto(null);
        return CodigoBarrasDto.from(c);
    }

    /**
     * Si un producto se da de alta con un código que ya existe en el registro de
     * códigos generados (libre), se vincula automáticamente.
     */
    @Transactional
    public void vincularSiExiste(Producto producto) {
        if (producto.getCodigoBarras() == null) {
            return;
        }
        codigoRepository.findByCodigo(producto.getCodigoBarras()).ifPresent(c -> {
            if (c.getProducto() != null && !c.getProducto().getId().equals(producto.getId())) {
                throw new BusinessException("El código " + c.getCodigo() + " ya está asignado a "
                        + c.getProducto().getNombre());
            }
            c.setProducto(producto);
        });
    }

    @Transactional(readOnly = true)
    public PageDto<CodigoBarrasDto> listar(String q, boolean soloLibres, int page, int size) {
        return PageDto.of(codigoRepository.buscar(q == null ? "" : q.trim(), soloLibres,
                PageRequest.of(page, size)), CodigoBarrasDto::from);
    }

    /** Dibuja el código como PNG. */
    public byte[] renderPng(String valor, FormatoCodigo formato, int ancho, int alto) {
        if (valor == null || valor.isBlank()) {
            throw new BusinessException("Valor vacío");
        }
        BarcodeFormat bf = formato == FormatoCodigo.EAN13 ? BarcodeFormat.EAN_13 : BarcodeFormat.CODE_128;
        try {
            BitMatrix matrix = new MultiFormatWriter().encode(valor.trim(), bf,
                    Math.max(80, Math.min(ancho, 1200)), Math.max(30, Math.min(alto, 600)),
                    Map.of(EncodeHintType.MARGIN, 10));
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", out);
            return out.toByteArray();
        } catch (WriterException | IllegalArgumentException | IOException e) {
            throw new BusinessException("No se pudo generar el código " + formato + ": " + e.getMessage());
        }
    }

    // ---------------------------------------------------------------------

    private CodigoBarras crearRegistro(FormatoCodigo formato, Usuario usuario) {
        CodigoBarras c = new CodigoBarras();
        c.setCodigo(siguienteCodigoLibre(formato));
        c.setFormato(formato);
        c.setGeneradoPor(usuario);
        return codigoRepository.save(c);
    }

    private void asignarInterno(CodigoBarras c, Producto p) {
        if (c.getProducto() != null && !c.getProducto().getId().equals(p.getId())) {
            throw new BusinessException("El código ya está asignado a " + c.getProducto().getNombre());
        }
        productoRepository.findByCodigoBarras(c.getCodigo()).ifPresent(otro -> {
            if (!otro.getId().equals(p.getId())) {
                throw new BusinessException("El código ya lo usa el producto " + otro.getNombre());
            }
        });
        // Si el producto tenía otro código generado por el sistema, ese queda libre.
        if (p.getCodigoBarras() != null && !p.getCodigoBarras().equals(c.getCodigo())) {
            codigoRepository.findByCodigo(p.getCodigoBarras()).ifPresent(anterior -> anterior.setProducto(null));
        }
        p.setCodigoBarras(c.getCodigo());
        c.setProducto(p);
    }

    private String siguienteCodigoLibre(FormatoCodigo formato) {
        for (int intentos = 0; intentos < 1000; intentos++) {
            long n = secuenciaService.siguiente(Secuencia.CODIGO_INTERNO);
            String codigo = formato == FormatoCodigo.EAN13
                    ? ean13(PREFIJO_EAN + String.format("%010d", n))
                    : PREFIJO_CODE128 + String.format("%07d", n);
            if (!codigoRepository.existsByCodigo(codigo) && !productoRepository.existsByCodigoBarras(codigo)) {
                return codigo;
            }
        }
        throw new BusinessException("No fue posible generar un código libre");
    }

    /** Agrega el dígito verificador a 12 dígitos. */
    static String ean13(String doceDigitos) {
        int suma = 0;
        for (int i = 0; i < 12; i++) {
            int d = doceDigitos.charAt(i) - '0';
            suma += (i % 2 == 0) ? d : d * 3;
        }
        int verificador = (10 - (suma % 10)) % 10;
        return doceDigitos + verificador;
    }
}
