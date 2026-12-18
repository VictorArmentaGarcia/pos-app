# Punto de Venta (POS) — Spring Boot + Angular + PostgreSQL

Sistema punto de venta web y responsivo: funciona en computadora, tablet y celular.
El almacén vive en la nube (PostgreSQL), así que todas las cajas y celulares comparten
existencias, ventas y alertas en tiempo real.

| Capa | Tecnología |
|---|---|
| Backend | Java 21 · Maven · Spring Boot 3.5 · Spring Security · JWT (jjwt) · JPA/Hibernate · ZXing |
| Frontend | Angular 22 (standalone + signals) · JsBarcode · html5-qrcode (cámara) |
| Base de datos | PostgreSQL 16 |
| Despliegue | Docker Compose (db + backend + nginx) |

---

## Funcionalidades

**Autenticación y vendedores**
- Inicio de sesión con usuario/contraseña → token **JWT** (expira en 12 h, configurable).
- Roles: **ADMIN** (todo) y **VENDEDOR** (vende, consulta productos y solo ve *sus* ventas).
- Módulo *Vendedores*: alta, edición, activar/desactivar, cambio de contraseña. Al desactivar un usuario su token deja de funcionar de inmediato.
- Cada venta queda ligada al vendedor que inició sesión (no se puede falsificar desde el cliente).

**Productos / almacén**
- Tipos de producto:
  - **Contable con código de barras** (por pieza, código de fábrica obligatorio).
  - **Nuevo sin código** (el sistema puede generarle un código interno al darlo de alta).
  - **A granel** (por kg si es sólido, por litro si es líquido; acepta decimales).
- Presentación **sólido / líquido**, con validación de unidad (no hay sólidos en litros ni líquidos en kilos).
- Entradas de mercancía, ajustes por conteo físico y **kardex** (bitácora de movimientos).
- Baja lógica (se conserva el historial).

**Generador de códigos de barras**
- **EAN-13** con prefijo `20` (rango que GS1 reserva para uso interno de tiendas, no choca con productos comerciales) y **CODE 128** (`INT0000001`…).
- Todos los códigos generados **se guardan** en la base de datos con quién y cuándo los generó y a qué producto están asignados.
- Generación por lotes (hasta 100), asignar/liberar, impresión de hojas de etiquetas con nombre y precio.
- Endpoint de imagen PNG: `GET /api/codigos/render?valor=...&formato=EAN13`.

**Venta**
- Captura con lector USB (escribe el código + Enter), con la **cámara del celular** 📷 o buscando por nombre.
- Productos a granel: se capturan en kg/L, en g/ml o **por importe** (“$40 de aceite”).
- Descuento, efectivo/tarjeta/transferencia, cálculo de cambio, atajo **F2** para cobrar.
- **Folio consecutivo** único (`V-00000001`), sin huecos aunque vendan varias cajas al mismo tiempo (bloqueo de fila en BD).
- Descuento de existencias con bloqueo pesimista: dos cajas no pueden vender la última pieza.
- **Ticket** imprimible (térmica 58 mm / 80 mm o carta), con datos del negocio, IVA desglosado y código de barras del folio. Se puede reimprimir desde el historial.
- Cancelación de ventas (solo ADMIN) con motivo: regresa los productos al almacén.

**Reportes** (ADMIN, exportables a CSV/Excel)
- Ventas: total, número, ticket promedio, canceladas, gráfica por día, por vendedor y por método de pago.
- Productos más vendidos.
- Almacén: existencias y valor del inventario a costo y a precio de venta.
- **Por agotarse**, con cantidad sugerida de compra.
- Movimientos de almacén.

**Alertas de productos por agotarse**
- Cada producto tiene *stock mínimo*. Cuando la existencia llega a ese nivel aparece en la 🔔 campana (con contador) y se muestra un aviso emergente.
- Se revisa cada 60 s y después de cada venta/entrada, en todos los equipos conectados.

---

## Opción 1: ejecutar todo con Docker (recomendado)

Requisitos: Docker y Docker Compose.

```bash
cp .env.example .env          # edita contraseñas, JWT_SECRET y datos del negocio
docker compose up -d --build
```

Abre **http://localhost** e ingresa con `admin` / la contraseña de `ADMIN_PASSWORD`
(por defecto `admin123`, **cámbiala** desde “Cambiar contraseña”).

## Opción 2: modo desarrollo (sin Docker)

1. **PostgreSQL** local:
   ```sql
   CREATE USER pos WITH PASSWORD 'pos123';
   CREATE DATABASE posdb OWNER pos;
   ```
2. **Backend** (puerto 8080). Las tablas se crean solas al arrancar:
   ```bash
   cd pos-backend
   mvn spring-boot:run
   ```
3. **Frontend** (puerto 4200, redirige `/api` al 8080 con `proxy.conf.json`):
   ```bash
   cd pos-frontend
   npm install
   npm start
   ```
   Abre http://localhost:4200. Para probar desde tu celular en la misma red: `http://IP-de-tu-PC:4200`.

---

## Publicar en la nube

**A) Un servidor (VPS) con Docker** — DigitalOcean, AWS Lightsail/EC2, Azure, Google Cloud, Hetzner, etc.
1. Instala Docker, copia el proyecto, crea el `.env` y ejecuta `docker compose up -d --build`.
2. Apunta tu dominio (p. ej. `pos.mitienda.com`) a la IP del servidor.
3. Pon **HTTPS** (obligatorio para usar la cámara del celular). Lo más sencillo es Caddy delante del contenedor `frontend`:
   ```
   pos.mitienda.com {
       reverse_proxy localhost:80
   }
   ```
   (cambia `PUERTO_WEB=8081` en `.env` y usa `reverse_proxy localhost:8081` si Caddy ocupa el 80).
4. Agrega tu dominio a `CORS_ORIGINS`.

**B) Servicios administrados**
- Base de datos: PostgreSQL administrado (Neon, Supabase, AWS RDS, Azure Database for PostgreSQL…). Solo cambia `DB_URL`, `DB_USER`, `DB_PASSWORD`.
- Backend: cualquier servicio que ejecute contenedores (Render, Railway, Fly.io, Cloud Run, Azure Container Apps) usando `pos-backend/Dockerfile`.
- Frontend: compila con `npm run build` y sube `dist/pos-frontend/browser` a cualquier hosting estático. Si el backend está en otro dominio, cambia `apiUrl` en `src/environments/environment.ts` (p. ej. `https://api.mitienda.com/api`) y agrega el dominio del frontend en `CORS_ORIGINS`.

**Respaldos:** programa un `pg_dump` diario, p. ej.
`docker compose exec db pg_dump -U pos posdb > respaldo_$(date +%F).sql`

---

## Uso desde celular

- Abre la URL en Chrome (Android) o Safari (iPhone) y usa **“Agregar a pantalla de inicio”**: se abre como app.
- El botón 📷 usa la cámara trasera para leer códigos EAN-13, EAN-8, UPC, CODE 128/39 y QR (requiere HTTPS).
- El ticket se puede imprimir en impresoras Bluetooth/WiFi compatibles con el sistema o guardarse como PDF y compartirse.

## Impresión de tickets

- En el ticket elige el ancho de papel (58 mm, 80 mm o carta) y pulsa **Imprimir**.
- En el diálogo del navegador selecciona la impresora térmica, márgenes **Ninguno** y escala **100 %**.
- Para imprimir directo sin diálogo en una caja fija (Windows): crea un acceso directo de Chrome con
  `chrome.exe --kiosk-printing --app=https://pos.mitienda.com` y configura la térmica como impresora predeterminada.

---

## API REST (resumen)

Todas requieren `Authorization: Bearer <token>` excepto login y render.

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/api/auth/login` | público | Devuelve el JWT y los datos del usuario |
| GET | `/api/auth/me` | todos | Usuario actual |
| PUT | `/api/auth/password` | todos | Cambiar mi contraseña |
| GET/POST | `/api/usuarios` | ADMIN | Listar / crear vendedores |
| PUT | `/api/usuarios/{id}` | ADMIN | Editar |
| PATCH | `/api/usuarios/{id}/activar` · `/desactivar` | ADMIN | Activar / desactivar |
| GET | `/api/productos?q=&tipo=&bajoStock=&page=&size=` | todos | Buscar productos |
| GET | `/api/productos/codigo/{codigo}` | todos | Buscar por código (escáner) |
| GET | `/api/productos/alertas` | todos | Productos por agotarse |
| POST/PUT/DELETE | `/api/productos[/{id}]` | ADMIN | Alta / edición / baja |
| POST | `/api/productos/{id}/entrada` · `/ajuste` | ADMIN | Movimientos de almacén |
| GET | `/api/productos/{id}/movimientos` | ADMIN | Kardex |
| POST | `/api/codigos/generar` | ADMIN | Generar códigos (`{formato, cantidad, productoId?}`) |
| GET | `/api/codigos?q=&soloLibres=` | ADMIN | Códigos almacenados |
| PUT | `/api/codigos/{id}/asignar/{productoId}` · `/liberar` | ADMIN | Asignar / liberar |
| GET | `/api/codigos/render?valor=&formato=` | público | Imagen PNG del código |
| POST | `/api/ventas` | todos | Registrar venta (devuelve el ticket con folio) |
| GET | `/api/ventas?desde=&hasta=&vendedorId=&estado=&folio=` | todos* | Historial (*vendedor: solo las suyas) |
| GET | `/api/ventas/{id}` · `/api/ventas/folio/{folio}` | todos* | Detalle / reimpresión |
| POST | `/api/ventas/{id}/cancelar` | ADMIN | Cancelar y regresar existencias |
| GET | `/api/reportes/ventas` · `/productos-vendidos` · `/inventario` · `/bajo-stock` · `/movimientos` | ADMIN | Reportes |
| GET | `/api/config/negocio` | todos | Datos del ticket |

Ejemplo de venta:
```json
POST /api/ventas
{
  "items": [ { "productoId": 1, "cantidad": 2 }, { "productoId": 3, "cantidad": 0.750 } ],
  "metodoPago": "EFECTIVO",
  "montoRecibido": 200,
  "descuento": 0
}
```

---

## Modelo de datos

```
usuarios ─┬─< ventas ─< detalle_ventas >── productos ─< movimientos_inventario
          └─< codigos_barras >──────────────┘
secuencias (FOLIO_VENTA, CODIGO_INTERNO)
```

## Estructura del proyecto

```
pos-app/
├── docker-compose.yml, .env.example
├── pos-backend/                     Spring Boot
│   └── src/main/java/com/pos/
│       ├── config/      Seguridad, CORS, datos iniciales, datos del negocio
│       ├── security/    JWT (generación, filtro), usuario actual
│       ├── entity/      Entidades JPA y enums
│       ├── repository/  Repositorios y consultas de reportes
│       ├── service/     Reglas de negocio (ventas, inventario, códigos, reportes)
│       ├── controller/  API REST
│       ├── dto/         Objetos de entrada/salida
│       └── exception/   Manejo global de errores (mensajes en español)
└── pos-frontend/                    Angular
    └── src/app/
        ├── core/        Servicios, interceptor JWT, guards, modelos
        ├── layout/      Menú lateral, campana de alertas
        ├── pages/       login, venta, historial, productos, códigos, reportes, usuarios
        └── shared/      Ticket, etiquetas, código de barras, lector de cámara
```

## Seguridad — antes de producción

- Cambia `JWT_SECRET`, `DB_PASSWORD` y `ADMIN_PASSWORD` (archivo `.env`).
- Usa siempre HTTPS.
- Contraseñas guardadas con BCrypt; la API es *stateless* (sin sesiones de servidor).
- `ddl-auto=update` crea las tablas automáticamente; para un entorno grande se recomienda migrar a Flyway y usar `DDL_AUTO=validate`.

## Configuración (variables de entorno del backend)

| Variable | Default | Descripción |
|---|---|---|
| `DB_URL` / `DB_USER` / `DB_PASSWORD` | localhost/posdb | Conexión PostgreSQL |
| `JWT_SECRET` | (ejemplo) | ≥ 32 caracteres |
| `JWT_EXPIRATION_MINUTES` | 720 | Duración de la sesión |
| `ADMIN_USER` / `ADMIN_PASSWORD` | admin / admin123 | Admin inicial |
| `CORS_ORIGINS` | localhost | Orígenes permitidos (coma) |
| `PERMITIR_STOCK_NEGATIVO` | false | Vender sin existencia |
| `NEGOCIO_*` | — | Datos del ticket; `NEGOCIO_TASA_IVA=0.16` |
| `TZ` | America/Mexico_City | Zona horaria de reportes y folios |
