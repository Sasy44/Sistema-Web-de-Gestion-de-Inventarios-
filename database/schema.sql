-- =====================================================================
-- schema.sql - Librería Rose
-- Base de datos para el sistema de gestión de inventarios y ventas.
-- MySQL 8 / MariaDB. Codificación utf8mb4.
-- =====================================================================

DROP DATABASE IF EXISTS libreria_db;
CREATE DATABASE libreria_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE libreria_db;

-- ---------------------------------------------------------------------
-- CLIENTES
-- ---------------------------------------------------------------------
CREATE TABLE clientes (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ci_nit          VARCHAR(20)  NOT NULL UNIQUE,
    nombres         VARCHAR(80)  NOT NULL,
    apellidos       VARCHAR(80)  NOT NULL DEFAULT '',
    telefono        VARCHAR(20),
    activo          TINYINT(1)   NOT NULL DEFAULT 1,
    fecha_registro  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- USUARIOS (personal, con rol incluido)
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    rol            ENUM('DUEÑO','EMPLEADO') NOT NULL DEFAULT 'EMPLEADO',
    ci             VARCHAR(20)  NOT NULL UNIQUE,
    nombres        VARCHAR(80)  NOT NULL,
    apellidos      VARCHAR(80)  NOT NULL,
    telefono       VARCHAR(20),
    email          VARCHAR(100) UNIQUE,
    direccion      VARCHAR(150),
    username       VARCHAR(40)  NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    activo         TINYINT(1)   NOT NULL DEFAULT 1,
    fecha_ingreso  DATE         NOT NULL DEFAULT (CURRENT_DATE)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- CATEGORIAS
-- ---------------------------------------------------------------------
CREATE TABLE categorias (
    id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre  VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- MARCAS (catálogo de marcas disponibles al crear productos)
-- ---------------------------------------------------------------------
CREATE TABLE marcas (
    id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre  VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- PROVEEDORES (el NIT es la clave primaria)
-- ---------------------------------------------------------------------
CREATE TABLE proveedores (
    nit             VARCHAR(20)  PRIMARY KEY,
    razon_social    VARCHAR(120) NOT NULL,
    contacto        VARCHAR(80),
    telefono        VARCHAR(20),
    email           VARCHAR(100),
    direccion       VARCHAR(150),
    activo          TINYINT(1)   NOT NULL DEFAULT 1,
    fecha_registro  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- PRODUCTOS
-- `nombre_id` es el código técnico único (clave primaria) y `nombre` es el
-- nombre visible, que puede repetirse entre proveedores distintos.
-- `proveedor_nit` indica a qué proveedor pertenece el producto (NULL = Propio).
-- ---------------------------------------------------------------------
CREATE TABLE productos (
    nombre_id           VARCHAR(100) PRIMARY KEY,
    nombre              VARCHAR(100) NOT NULL,
    marca               VARCHAR(100) NULL,
    categoria_id        INT UNSIGNED NOT NULL,
    proveedor_nit       VARCHAR(20) NULL,
    descripcion         TEXT,
    unidades_por_caja   INT UNSIGNED NULL,
    precio_compra       DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    precio_venta        DECIMAL(10,2) NOT NULL,
    precio_venta_caja   DECIMAL(10,2) NULL,
    stock_unidades      INT UNSIGNED NOT NULL DEFAULT 0,
    stock_minimo        INT UNSIGNED NOT NULL DEFAULT 0,
    activo              TINYINT(1) NOT NULL DEFAULT 1,
    fecha_registro      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_productos_categoria FOREIGN KEY (categoria_id) REFERENCES categorias(id),
    CONSTRAINT fk_productos_proveedor FOREIGN KEY (proveedor_nit) REFERENCES proveedores(nit)
        ON UPDATE CASCADE,
    CONSTRAINT chk_productos_caja CHECK (unidades_por_caja IS NULL OR unidades_por_caja > 0),
    CONSTRAINT chk_productos_precios CHECK (precio_compra >= 0 AND precio_venta >= 0),
    INDEX idx_productos_categoria (categoria_id),
    INDEX idx_productos_proveedor (proveedor_nit)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- COMPRAS (ingresos al almacén; una fila = un producto que ingresa)
-- ---------------------------------------------------------------------
CREATE TABLE compras (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    proveedor_nit    VARCHAR(20)  NOT NULL,
    usuario_id       INT UNSIGNED NOT NULL,
    nombre_id        VARCHAR(100) NOT NULL,
    fecha            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    nro_documento    VARCHAR(40),
    presentacion     ENUM('UNIDAD','CAJA') NOT NULL DEFAULT 'UNIDAD',
    cantidad         INT UNSIGNED NOT NULL,
    unidades_totales INT UNSIGNED NOT NULL,
    costo_unitario   DECIMAL(10,2) NOT NULL,
    subtotal         DECIMAL(12,2) AS (cantidad * costo_unitario) STORED,
    observaciones    VARCHAR(200),
    CONSTRAINT fk_compras_proveedor FOREIGN KEY (proveedor_nit) REFERENCES proveedores(nit)
        ON UPDATE CASCADE,
    CONSTRAINT fk_compras_usuario   FOREIGN KEY (usuario_id)    REFERENCES usuarios(id),
    CONSTRAINT fk_compras_producto  FOREIGN KEY (nombre_id)     REFERENCES productos(nombre_id)
        ON UPDATE CASCADE,
    CONSTRAINT chk_compras_cantidad CHECK (cantidad > 0),
    INDEX idx_compras_fecha (fecha),
    INDEX idx_compras_producto (nombre_id),
    INDEX idx_compras_documento (proveedor_nit, nro_documento)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- VENTAS (cabecera)
-- ---------------------------------------------------------------------
CREATE TABLE ventas (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    cliente_id    INT UNSIGNED NOT NULL,
    usuario_id    INT UNSIGNED NOT NULL,
    fecha         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    metodo_pago   ENUM('EFECTIVO','QR') NOT NULL DEFAULT 'EFECTIVO',
    estado        ENUM('COMPLETADA','ANULADA') NOT NULL DEFAULT 'COMPLETADA',
    subtotal      DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total         DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    CONSTRAINT fk_ventas_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id),
    CONSTRAINT fk_ventas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    INDEX idx_ventas_fecha (fecha),
    INDEX idx_ventas_cliente (cliente_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- DETALLE_VENTAS (productos de cada venta)
-- ---------------------------------------------------------------------
CREATE TABLE detalle_ventas (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    venta_id         INT UNSIGNED NOT NULL,
    nombre_id        VARCHAR(100) NOT NULL,
    presentacion     ENUM('UNIDAD','CAJA') NOT NULL DEFAULT 'UNIDAD',
    cantidad         INT UNSIGNED NOT NULL,
    unidades_totales INT UNSIGNED NOT NULL,
    precio_unitario  DECIMAL(10,2) NOT NULL,
    subtotal         DECIMAL(12,2) AS (cantidad * precio_unitario) STORED,
    CONSTRAINT fk_dventas_venta    FOREIGN KEY (venta_id)  REFERENCES ventas(id) ON DELETE CASCADE,
    CONSTRAINT fk_dventas_producto FOREIGN KEY (nombre_id) REFERENCES productos(nombre_id)
        ON UPDATE CASCADE,
    CONSTRAINT chk_dventas_cantidad CHECK (cantidad > 0),
    INDEX idx_dventas_producto (nombre_id)
) ENGINE=InnoDB;
