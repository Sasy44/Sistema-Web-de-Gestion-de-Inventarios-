# Librería Rose — Sistema de Inventarios y Ventas

Sistema web completo para la gestión de inventario, compras, ventas y reportes de la
**Librería Rose**, construido con arquitectura **MVC** y código comentado en español.

## Tecnologías

- **Backend:** Node.js + Express
- **Vistas:** EJS (renderizado en servidor)
- **Base de datos:** MySQL 8 (paquete `mysql2`, consultas preparadas)
- **Autenticación:** `express-session` + `bcryptjs`
- **Estilos y gráficos:** CSS propio + Bootstrap 5 (CDN) + Chart.js (CDN)
- **Configuración:** archivo `.env`

## Estructura del proyecto (MVC)

```
libreria/
├── app.js                 # Punto de entrada (Express, sesiones, rutas)
├── config/                # Conexión a la base de datos
│   └── db.js
├── models/                # Acceso a datos (consultas preparadas)
│   ├── ProductoModel.js
│   ├── ProveedorModel.js
│   ├── CompraModel.js
│   ├── VentaModel.js
│   ├── ClienteModel.js
│   ├── UsuarioModel.js
│   └── ReporteModel.js
├── controllers/           # Lógica de cada módulo
├── views/                 # Plantillas EJS (con partials/)
│   ├── partials/          # header, navbar, footer
│   └── ...
├── routes/                # Rutas por módulo
├── middlewares/           # Autenticación, roles y manejo de errores
├── public/                # css, js, imágenes
├── database/              # schema.sql y seed.js
├── .env.example
└── package.json
```

## Requisitos

- Node.js 18 o superior
- MySQL 8 (o MariaDB 10.4+) en ejecución

## Instalación y ejecución

### 1. Instalar dependencias

```bash
npm install
```

### 2. Crear la base de datos

Ejecuta el script `database/schema.sql` en tu servidor MySQL. Desde la terminal:

```bash
mysql -u root -p < database/schema.sql
```

O bien ábrelo y ejecútalo desde tu cliente (HeidiSQL, phpMyAdmin, Workbench, etc.).
El script crea la base `libreria_db` con las tablas:
`clientes`, `usuarios`, `categorias`, `proveedores`, `productos`, `compras`, `ventas` y `detalle_ventas`.

### 3. Cargar datos de ejemplo

```bash
npm run seed
```

Esto inserta:

- Un usuario **DUEÑO** (`admin`) y uno **EMPLEADO** (`empleado`) con contraseñas
  encriptadas con bcrypt.
- El cliente **Consumidor Final** (`ci_nit = '0'`) junto con clientes de prueba.
- Catálogo de categorías y marcas.
- **10 proveedores**, cada uno con **10 productos distintos** (100 en total), con una
  temática acorde a cada proveedor.
- Compras iniciales para que los productos tengan stock y queden vinculados a proveedores.
- **15 ventas realizadas** (con su detalle y cliente) para probar ventas, reportes y dashboard.

### 4. Configurar el archivo `.env`

Copia `.env.example` a `.env` y ajusta los valores:

```bash
cp .env.example .env
```

```ini
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=libreria_db
SESSION_SECRET=cambia_este_secreto
```

### 5. Ejecutar

```bash
npm start
```

Abre el navegador en **http://localhost:3000**.

## Credenciales de acceso (creadas por el seed)

| Rol      | Usuario    | Contraseña    |
|----------|------------|---------------|
| DUEÑO    | `admin`    | `admin123`    |
| EMPLEADO | `empleado` | `empleado123` |

## Módulos y permisos

| Módulo                     | DUEÑO | EMPLEADO |
|----------------------------|:-----:|:--------:|
| Dashboard                  |  ✔   |    ✔    |
| Consulta de productos      |  ✔   |    ✔    |
| CRUD de productos          |  ✔   |    ✗    |
| Proveedores y compras      |  ✔   |    ✗    |
| Ventas y factura           |  ✔   |    ✔    |
| Reportes                   |  ✔   |    ✗    |
| Gestión de usuarios        |  ✔   |    ✗    |

## Funcionalidades principales

- **Inicio de sesión** con validación bcrypt y sesiones `httpOnly`.
- **Dashboard** con tarjetas resumen, alertas de bajo stock, gráfico de ventas por día
  (Chart.js), top 5 de productos y últimas ventas.
- **Proveedores** (NIT, razón social, contacto, etc.) con baja lógica y sección
  *"Productos que compramos"* para crear productos y registrar compras/ingresos al almacén.
- **Productos** con clave primaria basada en el nombre (`nombre_id`), filtros por nombre,
  categoría, marca y proveedor (deducido de las compras), y visualización de stock en
  cajas completas + unidades sueltas.
- **Ventas** con buscador de productos, carrito, presentación UNIDAD/CAJA, datos del cliente,
  método de pago (EFECTIVO/QR) y registro transaccional con control de stock
  (`SELECT ... FOR UPDATE`). Anulación con devolución de stock y factura imprimible
  (`F-00000001`).
- **Reportes**: productos más vendidos y productos con bajo stock, con filtros por
  producto y por mes/año, y botón *Imprimir* (`@media print`).

## Notas de seguridad

- Contraseñas con hash **bcrypt**; nunca se almacenan en texto plano.
- **Todas** las consultas usan parámetros preparados (no se concatena SQL con datos del usuario).
- Validación de datos en el servidor (campos obligatorios, cantidades > 0, precios ≥ 0).
- Controladores delgados: la lógica de datos reside en los modelos.
- Manejo de errores centralizado y páginas 404 / 403 / 500 amigables.
