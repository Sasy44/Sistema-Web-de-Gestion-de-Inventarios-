/**
 * database/seed.js
 * Carga datos de ejemplo en la base `libreria_db`.
 *
 * IMPORTANTE: ejecutar DESPUÉS de crear las tablas con schema.sql.
 * Uso:  npm run seed
 *
 * Crea:
 *   - Un usuario DUEÑO y un usuario EMPLEADO (contraseñas con hash bcrypt).
 *   - El cliente "Consumidor Final" y algunos clientes de prueba.
 *   - El catálogo de categorías y marcas disponibles al crear productos.
 *   - 10 proveedores, cada uno con 10 productos distintos (100 en total),
 *     con una temática acorde a cada proveedor.
 *   - Compras iniciales para que todos los productos tengan stock.
 *   - 15 ventas realizadas (cabecera + detalle) para probar ventas, reportes y dashboard.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

// Credenciales iniciales (se documentan también en el README).
const CREDENCIALES = {
  dueno: { username: 'admin', password: 'admin123' },
  empleado: { username: 'empleado', password: 'empleado123' }
};

async function sembrar() {
  const conexion = await pool.getConnection();
  try {
    console.log('• Generando hashes de contraseñas...');
    const hashDueno = await bcrypt.hash(CREDENCIALES.dueno.password, 10);
    const hashEmpleado = await bcrypt.hash(CREDENCIALES.empleado.password, 10);

    console.log('• Limpiando tablas...');
    await conexion.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const tabla of ['detalle_ventas', 'ventas', 'compras', 'productos', 'proveedores', 'categorias', 'marcas', 'clientes', 'usuarios']) {
      await conexion.query(`TRUNCATE TABLE ${tabla}`);
    }
    await conexion.query('SET FOREIGN_KEY_CHECKS = 1');

    // -----------------------------------------------------------------
    // USUARIOS
    // -----------------------------------------------------------------
    console.log('• Insertando usuarios...');
    await conexion.query(
      `INSERT INTO usuarios (rol, ci, nombres, apellidos, telefono, email, direccion, username, password_hash, activo, fecha_ingreso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURDATE())`,
      ['DUEÑO', '70012345', 'Rosa', 'Martínez', '71234567', 'rosa@libreriarose.bo', 'Av. Principal 123', CREDENCIALES.dueno.username, hashDueno]
    );
    await conexion.query(
      `INSERT INTO usuarios (rol, ci, nombres, apellidos, telefono, email, direccion, username, password_hash, activo, fecha_ingreso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURDATE())`,
      ['EMPLEADO', '70098765', 'Juan', 'Pérez', '76543210', 'juan@libreriarose.bo', 'Calle Secundaria 456', CREDENCIALES.empleado.username, hashEmpleado]
    );
    const [usuarios] = await conexion.query(
      'SELECT id, username FROM usuarios WHERE username IN (?, ?)',
      [CREDENCIALES.dueno.username, CREDENCIALES.empleado.username]
    );
    const idDueno = usuarios.find((u) => u.username === CREDENCIALES.dueno.username).id;
    const idEmpleado = usuarios.find((u) => u.username === CREDENCIALES.empleado.username).id;
    // Los vendedores se alternan para que las ventas queden registradas por ambos usuarios.
    const idVendedores = [idDueno, idEmpleado];

    // -----------------------------------------------------------------
    // CLIENTES
    // -----------------------------------------------------------------
    console.log('• Insertando clientes...');
    // [ci_nit, nombres, apellidos, telefono]
    const clientes = [
      ['0', 'Consumidor Final', '', null],
      ['8123456', 'María Fernanda', 'Gutiérrez', '71234501'],
      ['7256789', 'Carlos Alberto', 'Rojas', '72345602'],
      ['9345670', 'Lucía Fernanda', 'Vargas', '73456703'],
      ['6456781', 'Jorge Luis', 'Mamani', '74567804'],
      ['5678902', 'Ana Paula', 'Choque', '75678905'],
      ['4567893', 'Roberto Carlos', 'Flores', '76789006']
    ];
    const idCliente = {};
    for (const c of clientes) {
      const [res] = await conexion.query(
        `INSERT INTO clientes (ci_nit, nombres, apellidos, telefono, activo)
         VALUES (?, ?, ?, ?, 1)`,
        c
      );
      idCliente[c[0]] = res.insertId;
    }

    // -----------------------------------------------------------------
    // CATEGORIAS
    // -----------------------------------------------------------------
    console.log('• Insertando categorías...');
    const categorias = [
      'Lápices', 'Borradores', 'Cuadernos', 'Libros', 'Bolígrafos', 'Marcadores',
      'Diccionarios', 'Oficina', 'Papel', 'Geometría', 'Escolar', 'Arte',
      'Mochilas', 'Accesorios', 'Textil', 'Libros Técnicos', 'Libros Infantiles'
    ];
    for (const nombre of categorias) {
      await conexion.query('INSERT INTO categorias (nombre) VALUES (?)', [nombre]);
    }
    const [cats] = await conexion.query('SELECT id, nombre FROM categorias');
    const idCat = (nombre) => cats.find((c) => c.nombre === nombre).id;

    // -----------------------------------------------------------------
    // MARCAS (catálogo reutilizable al crear productos)
    // -----------------------------------------------------------------
    console.log('• Insertando marcas...');
    const marcas = [
      'Faber-Castell', 'Pelikan', 'Maped', 'Scribe', 'Sudamericana', 'Salamandra',
      'Alfaguara', 'Plaza & Janés', 'RM', 'Debolsillo', 'Losada', 'Pilot', 'Post-it',
      'Sharpie', 'Alba', 'Canson', 'Swingline', '3M', 'Casio', 'Santillana', 'Larousse',
      'Espasa', 'Pearson', 'Cengage', 'Baldor', 'Omega', 'Anaya', 'McGraw-Hill',
      'Trillas', 'Totto', 'Susaeta', 'HP', 'Report'
    ];
    for (const nombre of marcas) {
      await conexion.query('INSERT INTO marcas (nombre) VALUES (?)', [nombre]);
    }

    // -----------------------------------------------------------------
    // PROVEEDORES (10 en total)
    // -----------------------------------------------------------------
    console.log('• Insertando proveedores...');
    // [nit, razon_social, contacto, telefono, email, direccion]
    const proveedores = [
      ['1023456019', 'Distribuidora Escolar Andina', 'María López', '22334455', 'ventas@escolarandina.bo', 'Parque Industrial, Bloque A'],
      ['2034567028', 'Importadora Libros del Sur', 'Carlos Quispe', '22667788', 'contacto@librosdelsur.bo', 'Av. Las Américas 777'],
      ['3045678037', 'Papelería Central SRL', 'Ana Gutiérrez', '22445566', 'ventas@papeleriacentral.bo', 'Calle Comercio 210'],
      ['4056789046', 'Distribuidora del Valle', 'Luis Fernández', '22889900', 'info@distrivalle.bo', 'Av. Busch 1400'],
      ['5067890055', 'Comercial Andina Import', 'Patricia Rojas', '22112233', 'compras@comercialandina.bo', 'Zona Central, Calle 5'],
      ['6078901064', 'Importadora La Paz', 'Jorge Mamani', '22446688', 'ventas@impolapaz.bo', 'Av. 6 de Agosto 2200'],
      ['7089012073', 'Librería Técnica Boliviana', 'Silvia Céspedes', '22778899', 'contacto@libtecnicabol.bo', 'Calle Loayza 350'],
      ['8090123082', 'Distribuidora Estudiantil', 'Marco Antonio Cruz', '22990011', 'ventas@distestudiantil.bo', 'Av. Buenos Aires 900'],
      ['9101234091', 'Papelera Nacional', 'Rocío Villarroel', '22334477', 'info@papeleranacional.bo', 'Parque Industrial, Bloque C'],
      ['1112345100', 'Editorial Sur Boliviano', 'Andrés Salazar', '22665544', 'contacto@editorialsur.bo', 'Calle Potosí 1200']
    ];
    for (const p of proveedores) {
      await conexion.query(
        `INSERT INTO proveedores (nit, razon_social, contacto, telefono, email, direccion, activo)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        p
      );
    }

    // -----------------------------------------------------------------
    // PRODUCTOS (10 por proveedor, con temática coherente; 100 en total)
    // -----------------------------------------------------------------
    console.log('• Insertando productos...');
    // Por cada producto: [nombre, marca, categoria, descripcion, unidades_por_caja,
    //                     precio_compra, precio_venta, precio_venta_caja, stock_minimo]
    const catalogo = [
      {
        proveedor: '1023456019', // Papelería escolar
        productos: [
          ['Lápiz Grafito HB', 'Faber-Castell', 'Lápices', 'Lápiz de grafito negro HB', 12, 1.50, 2.50, 26.00, 20],
          ['Lápiz Rojo', 'Faber-Castell', 'Lápices', 'Lápiz de color rojo', 12, 1.20, 2.00, 20.00, 15],
          ['Lápiz Bicolor Rojo/Azul', 'Faber-Castell', 'Lápices', 'Lápiz bicolor rojo y azul', 12, 1.40, 2.30, 24.00, 15],
          ['Lápiz de Color x12', 'Faber-Castell', 'Lápices', 'Estuche de 12 lápices de color', 12, 12.00, 18.00, 200.00, 10],
          ['Borrador Blanco', 'Pelikan', 'Borradores', 'Borrador blanco de goma', 10, 1.00, 2.00, 16.00, 10],
          ['Borrador de Nata', 'Faber-Castell', 'Borradores', 'Borrador de nata suave', null, 2.50, 4.50, null, 8],
          ['Tajador Metálico', 'Maped', 'Escolar', 'Tajador de metal con depósito', null, 3.00, 5.00, null, 10],
          ['Regla Plástica 30 cm', 'Maped', 'Geometría', 'Regla plástica graduada de 30 centímetros', null, 2.00, 3.50, null, 10],
          ['Juego de Geometría 5 Piezas', 'Maped', 'Geometría', 'Compás, regla, escuadras y transportador', null, 8.00, 13.00, null, 8],
          ['Cartuchera Escolar', 'Scribe', 'Escolar', 'Cartuchera de tela con cierre', null, 10.00, 16.00, null, 8]
        ]
      },
      {
        proveedor: '2034567028', // Literatura
        productos: [
          ['Libro: Cien Años de Soledad', 'Sudamericana', 'Libros', 'Novela de Gabriel García Márquez', null, 45.00, 70.00, null, 5],
          ['Libro: El Principito', 'Salamandra', 'Libros', 'Clásico de Antoine de Saint-Exupéry', null, 30.00, 50.00, null, 5],
          ['Libro: Don Quijote de la Mancha', 'Alfaguara', 'Libros', 'Novela de Miguel de Cervantes', null, 55.00, 85.00, null, 4],
          ['Libro: La Casa de los Espíritus', 'Plaza & Janés', 'Libros', 'Novela de Isabel Allende', null, 40.00, 62.00, null, 5],
          ['Libro: Rayuela', 'Alfaguara', 'Libros', 'Novela de Julio Cortázar', null, 48.00, 75.00, null, 4],
          ['Libro: Crónica de una Muerte Anunciada', 'Sudamericana', 'Libros', 'Novela de Gabriel García Márquez', null, 38.00, 58.00, null, 5],
          ['Libro: Pedro Páramo', 'RM', 'Libros', 'Novela de Juan Rulfo', null, 35.00, 55.00, null, 5],
          ['Libro: La Ciudad y los Perros', 'Alfaguara', 'Libros', 'Novela de Mario Vargas Llosa', null, 42.00, 65.00, null, 4],
          ['Libro: Ficciones', 'Debolsillo', 'Libros', 'Cuentos de Jorge Luis Borges', null, 36.00, 56.00, null, 5],
          ['Libro: Veinte Poemas de Amor', 'Losada', 'Libros', 'Poesía de Pablo Neruda', null, 28.00, 45.00, null, 5]
        ]
      },
      {
        proveedor: '3045678037', // Cuadernos y escritura
        productos: [
          ['Cuaderno Universitario 100 hojas', 'Scribe', 'Cuadernos', 'Cuaderno universitario cosido, 100 hojas', 10, 8.00, 12.00, 100.00, 15],
          ['Cuaderno Anillado A4', 'Kimberly', 'Cuadernos', 'Cuaderno anillado tamaño A4', 6, 15.00, 22.00, 110.00, 10],
          ['Cuaderno Espiral 80 hojas', 'Scribe', 'Cuadernos', 'Cuaderno de espiral, 80 hojas', 12, 6.50, 10.00, 110.00, 15],
          ['Cuaderno Doble Línea 50 hojas', 'Scribe', 'Cuadernos', 'Cuaderno rayado doble línea, 50 hojas', 12, 5.00, 8.00, 90.00, 15],
          ['Bolígrafo Azul', 'Pilot', 'Bolígrafos', 'Bolígrafo de tinta azul, punta fina', 12, 1.80, 3.00, 30.00, 20],
          ['Bolígrafo Negro', 'Pilot', 'Bolígrafos', 'Bolígrafo de tinta negra, punta fina', 12, 1.80, 3.00, 30.00, 20],
          ['Bolígrafo Rojo', 'Pilot', 'Bolígrafos', 'Bolígrafo de tinta roja, punta fina', 12, 1.80, 3.00, 30.00, 20],
          ['Lapicero Gel Azul', 'Pilot', 'Bolígrafos', 'Lapicero de gel tinta azul', null, 3.50, 6.00, null, 15],
          ['Lapicero Gel Negro', 'Pilot', 'Bolígrafos', 'Lapicero de gel tinta negra', null, 3.50, 6.00, null, 15],
          ['Bloc de Notas Adhesivas', 'Post-it', 'Oficina', 'Bloc de notas adhesivas 76x76 mm', null, 6.00, 10.00, null, 10]
        ]
      },
      {
        proveedor: '4056789046', // Arte y dibujo
        productos: [
          ['Colores de Madera x12', 'Faber-Castell', 'Arte', 'Estuche de 12 lápices de color de madera', 12, 12.00, 18.00, 200.00, 10],
          ['Colores de Madera x24', 'Faber-Castell', 'Arte', 'Estuche de 24 lápices de color de madera', 6, 22.00, 34.00, 190.00, 8],
          ['Marcador Permanente Negro', 'Sharpie', 'Marcadores', 'Marcador permanente punta gruesa, negro', 12, 4.00, 7.00, 75.00, 12],
          ['Marcador Permanente Azul', 'Sharpie', 'Marcadores', 'Marcador permanente punta gruesa, azul', 12, 4.00, 7.00, 75.00, 12],
          ['Marcador Permanente Rojo', 'Sharpie', 'Marcadores', 'Marcador permanente punta gruesa, rojo', 12, 4.00, 7.00, 75.00, 12],
          ['Marcadores para Pizarra x4', 'Pilot', 'Marcadores', 'Juego de 4 marcadores para pizarra blanca', null, 15.00, 24.00, null, 8],
          ['Acuarelas x12 Colores', 'Faber-Castell', 'Arte', 'Paleta de acuarelas con 12 colores', null, 18.00, 28.00, null, 8],
          ['Témpera 250 ml', 'Alba', 'Arte', 'Pintura témpera lavable, 250 ml', null, 12.00, 19.00, null, 8],
          ['Pincel Redondo N.º 8', 'Alba', 'Arte', 'Pincel redondo de cerda, número 8', null, 4.00, 7.00, null, 10],
          ['Block de Dibujo A4', 'Canson', 'Arte', 'Block de dibujo blanco tamaño A4', null, 14.00, 22.00, null, 8]
        ]
      },
      {
        proveedor: '5067890055', // Oficina
        productos: [
          ['Perforadora de 2 Huecos', 'Maped', 'Oficina', 'Perforadora metálica de 2 huecos', null, 22.00, 35.00, null, 5],
          ['Grapadora Metálica', 'Swingline', 'Oficina', 'Grapadora metálica de escritorio', null, 25.00, 40.00, null, 5],
          ['Caja de Clics 24/6', 'Swingline', 'Oficina', 'Caja de grapas 24/6', null, 4.00, 7.00, null, 10],
          ['Tijera Escolar Punta Roma', 'Maped', 'Oficina', 'Tijera de acero inoxidable punta roma', null, 5.00, 9.00, null, 10],
          ['Cinta Adhesiva Transparente', '3M', 'Oficina', 'Cinta adhesiva transparente 18 mm', null, 3.00, 5.00, null, 12],
          ['Archivador de Palanca', 'Scribe', 'Oficina', 'Archivador con mecanismo de palanca', null, 12.00, 19.00, null, 8],
          ['Carpeta con Elástico', 'Scribe', 'Oficina', 'Carpeta plástica con elástico', null, 3.00, 5.50, null, 12],
          ['Sobre Manila Carta x10', 'Report', 'Oficina', 'Paquete de 10 sobres manila tamaño carta', null, 5.00, 8.00, null, 10],
          ['Corchetes Metálicos', 'Swingline', 'Oficina', 'Caja de corchetes metálicos', null, 3.50, 6.00, null, 12],
          ['Calculadora Básica de Mesa', 'Casio', 'Oficina', 'Calculadora de escritorio de 12 dígitos', null, 45.00, 70.00, null, 4]
        ]
      },
      {
        proveedor: '6078901064', // Diccionarios y referencia
        productos: [
          ['Diccionario Escolar Ilustrado', 'Santillana', 'Diccionarios', 'Diccionario escolar con ilustraciones a color', null, 35.00, 55.00, null, 5],
          ['Diccionario de Sinónimos y Antónimos', 'Larousse', 'Diccionarios', 'Diccionario de sinónimos y antónimos', null, 40.00, 62.00, null, 4],
          ['Diccionario Inglés-Español', 'Larousse', 'Diccionarios', 'Diccionario bilingüe inglés-español', null, 45.00, 70.00, null, 4],
          ['Atlas Geográfico Universal', 'Santillana', 'Diccionarios', 'Atlas geográfico a todo color', null, 50.00, 78.00, null, 4],
          ['Enciclopedia Básica Escolar', 'Santillana', 'Diccionarios', 'Enciclopedia escolar de consulta', null, 65.00, 98.00, null, 3],
          ['Diccionario de la Lengua Española', 'Espasa', 'Diccionarios', 'Diccionario general de la lengua española', null, 90.00, 140.00, null, 3],
          ['Manual de Ortografía', 'Santillana', 'Diccionarios', 'Manual práctico de ortografía', null, 30.00, 48.00, null, 5],
          ['Tabla Periódica Escolar', 'Santillana', 'Diccionarios', 'Tabla periódica de los elementos', null, 8.00, 13.00, null, 8],
          ['Mapa de Bolivia Escolar', 'Santillana', 'Diccionarios', 'Mapa político de Bolivia', null, 10.00, 16.00, null, 8],
          ['Glosario de Términos Científicos', 'Santillana', 'Diccionarios', 'Glosario de términos científicos', null, 42.00, 65.00, null, 4]
        ]
      },
      {
        proveedor: '7089012073', // Libros técnicos / universitarios
        productos: [
          ['Libro: Física Universitaria', 'Pearson', 'Libros Técnicos', 'Texto universitario de Física', null, 80.00, 120.00, null, 3],
          ['Libro: Cálculo de Una Variable', 'Cengage', 'Libros Técnicos', 'Texto universitario de cálculo', null, 85.00, 130.00, null, 3],
          ['Libro: Álgebra de Baldor', 'Baldor', 'Libros Técnicos', 'Texto clásico de álgebra elemental', null, 55.00, 85.00, null, 3],
          ['Libro: Aritmética de Baldor', 'Baldor', 'Libros Técnicos', 'Texto clásico de aritmética', null, 50.00, 78.00, null, 3],
          ['Libro: Química General', 'Pearson', 'Libros Técnicos', 'Texto universitario de química', null, 78.00, 118.00, null, 3],
          ['Libro: Biología Molecular', 'Omega', 'Libros Técnicos', 'Texto de biología molecular', null, 95.00, 145.00, null, 2],
          ['Libro: Programación en Python', 'Anaya', 'Libros Técnicos', 'Introducción a la programación en Python', null, 70.00, 105.00, null, 3],
          ['Libro: Estadística Aplicada', 'McGraw-Hill', 'Libros Técnicos', 'Texto de estadística aplicada', null, 68.00, 102.00, null, 3],
          ['Libro: Mecánica de Materiales', 'Cengage', 'Libros Técnicos', 'Texto de mecánica de materiales', null, 88.00, 135.00, null, 2],
          ['Libro: Redacción Técnica', 'Trillas', 'Libros Técnicos', 'Manual de redacción técnica', null, 45.00, 70.00, null, 4]
        ]
      },
      {
        proveedor: '8090123082', // Mochilas y artículos escolares
        productos: [
          ['Mochila Escolar Reforzada', 'Totto', 'Mochilas', 'Mochila escolar con costuras reforzadas', null, 120.00, 180.00, null, 4],
          ['Mochila con Ruedas', 'Totto', 'Mochilas', 'Mochila escolar con ruedas y carro', null, 180.00, 260.00, null, 3],
          ['Lonchera Térmica', 'Totto', 'Accesorios', 'Lonchera térmica para alimentos', null, 45.00, 72.00, null, 5],
          ['Estuche Doble Cuerpo', 'Totto', 'Accesorios', 'Estuche escolar de doble cuerpo', null, 30.00, 48.00, null, 6],
          ['Botella Reutilizable 600 ml', 'Totto', 'Accesorios', 'Botella reutilizable libre de BPA', null, 25.00, 40.00, null, 6],
          ['Bandera Escolar de Bolivia', null, 'Escolar', 'Bandera oficial de Bolivia para actos', null, 20.00, 32.00, null, 6],
          ['Uniforme de Deporte', null, 'Textil', 'Conjunto deportivo escolar', null, 90.00, 140.00, null, 4],
          ['Calcetines Escolares', null, 'Textil', 'Par de calcetines escolares', null, 12.00, 20.00, null, 8],
          ['Agenda Escolar 2026', 'Scribe', 'Oficina', 'Agenda escolar con datos útiles', null, 35.00, 55.00, null, 6],
          ['Compás Escolar Metálico', 'Maped', 'Geometría', 'Compás metálico para dibujo técnico', null, 9.00, 15.00, null, 8]
        ]
      },
      {
        proveedor: '9101234091', // Papel e impresión
        productos: [
          ['Resma de Papel Bond Carta', 'Report', 'Papel', 'Resma de 500 hojas bond tamaño carta', null, 16.00, 22.00, null, 5],
          ['Resma de Papel Bond Oficio', 'Report', 'Papel', 'Resma de 500 hojas bond tamaño oficio', null, 18.00, 25.00, null, 5],
          ['Papel Fotográfico A4 x20', 'HP', 'Papel', 'Paquete de 20 hojas fotográficas A4', null, 25.00, 40.00, null, 5],
          ['Papel Lustre Carta x10', 'Report', 'Papel', 'Paquete de 10 hojas lustre carta', null, 6.00, 10.00, null, 8],
          ['Cartulina de Color', 'Report', 'Papel', 'Pliego de cartulina de color', null, 2.00, 3.50, null, 12],
          ['Bloc Cuadriculado A4', 'Scribe', 'Papel', 'Bloc de hojas cuadriculadas A4', null, 8.00, 13.00, null, 8],
          ['Micas Plásticas Carta x10', 'Report', 'Oficina', 'Paquete de 10 micas plásticas carta', null, 12.00, 19.00, null, 8],
          ['Papel Crepé', 'Report', 'Papel', 'Rollo de papel crepé de color', null, 3.00, 5.00, null, 10],
          ['Cartón Corrugado', 'Report', 'Papel', 'Pliego de cartón corrugado', null, 4.00, 6.50, null, 10],
          ['Rollo Térmico para Factura', 'HP', 'Papel', 'Rollo térmico para impresora de facturas', null, 10.00, 16.00, null, 8]
        ]
      },
      {
        proveedor: '1112345100', // Libros infantiles
        productos: [
          ['Libro: Charlie y la Fábrica de Chocolate', 'Alfaguara', 'Libros Infantiles', 'Novela infantil de Roald Dahl', null, 32.00, 52.00, null, 5],
          ['Libro: Matilda', 'Alfaguara', 'Libros Infantiles', 'Novela infantil de Roald Dahl', null, 28.00, 45.00, null, 5],
          ['Libro: Harry Potter y la Piedra Filosofal', 'Salamandra', 'Libros Infantiles', 'Novela juvenil de J. K. Rowling', null, 55.00, 85.00, null, 4],
          ['Cuento: La Sirenita', 'Susaeta', 'Libros Infantiles', 'Cuento clásico ilustrado', null, 18.00, 28.00, null, 6],
          ['Cuento: Caperucita Roja', 'Susaeta', 'Libros Infantiles', 'Cuento clásico ilustrado', null, 18.00, 28.00, null, 6],
          ['Libro para Colorear Animales', 'Susaeta', 'Libros Infantiles', 'Libro de colorear con animales', null, 12.00, 19.00, null, 8],
          ['Álbum de Cuentos Clásicos', 'Susaeta', 'Libros Infantiles', 'Recopilación de cuentos clásicos', null, 40.00, 62.00, null, 4],
          ['Libro: El Mago de Oz', 'Alfaguara', 'Libros Infantiles', 'Novela infantil de L. Frank Baum', null, 26.00, 42.00, null, 5],
          ['Libro de Adivinanzas y Rimas', 'Susaeta', 'Libros Infantiles', 'Recopilación de adivinanzas y rimas', null, 15.00, 24.00, null, 6],
          ['Cuento: Blancanieves', 'Susaeta', 'Libros Infantiles', 'Cuento clásico ilustrado', null, 18.00, 28.00, null, 6]
        ]
      }
    ];

    // Se insertan los productos. El `nombre_id` es el código técnico único de cada
    // producto (en el seed coincide con el nombre visible) y queda vinculado a su proveedor.
    const productosCreados = [];
    for (const grupo of catalogo) {
      for (const p of grupo.productos) {
        const [nombre, marca, categoria, descripcion, upc, precioCompra, precioVenta, precioVentaCaja, stockMinimo] = p;
        await conexion.query(
          `INSERT INTO productos
             (nombre_id, nombre, marca, categoria_id, proveedor_nit, descripcion, unidades_por_caja,
              precio_compra, precio_venta, precio_venta_caja, stock_unidades, stock_minimo, activo)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1)`,
          [nombre, nombre, marca, idCat(categoria), grupo.proveedor, descripcion, upc, precioCompra, precioVenta, precioVentaCaja, stockMinimo]
        );
        productosCreados.push({
          nombre,
          proveedor: grupo.proveedor,
          unidades_por_caja: upc,
          precio_compra: precioCompra
        });
      }
    }

    // -----------------------------------------------------------------
    // COMPRAS INICIALES (dan stock a cada producto, en cajas o unidades)
    // -----------------------------------------------------------------
    console.log('• Registrando compras iniciales...');
    for (const prod of productosCreados) {
      const esCaja = prod.unidades_por_caja != null;
      const presentacion = esCaja ? 'CAJA' : 'UNIDAD';
      const cantidad = esCaja ? 5 : 40;
      const unidadesTotales = esCaja ? cantidad * prod.unidades_por_caja : cantidad;
      const costoUnitario = esCaja ? prod.precio_compra * prod.unidades_por_caja : prod.precio_compra;

      await conexion.query(
        `INSERT INTO compras
           (proveedor_nit, usuario_id, nombre_id, nro_documento, presentacion,
            cantidad, unidades_totales, costo_unitario, observaciones)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [prod.proveedor, idDueno, prod.nombre, 'FAC-' + prod.proveedor.slice(-4), presentacion, cantidad, unidadesTotales, costoUnitario, 'Compra inicial de ejemplo']
      );

      await conexion.query(
        'UPDATE productos SET stock_unidades = stock_unidades + ? WHERE nombre_id = ?',
        [unidadesTotales, prod.nombre]
      );
    }

    // -----------------------------------------------------------------
    // VENTAS REALIZADAS (15 ventas con su detalle y control de stock)
    // -----------------------------------------------------------------
    console.log('• Registrando ventas...');
    // { cliente: ci_nit, metodo: 'EFECTIVO' | 'QR', diasAtras, items: [[producto, presentacion, cantidad]] }
    const ventas = [
      { cliente: '8123456', metodo: 'EFECTIVO', diasAtras: 0, items: [['Lápiz Grafito HB', 'UNIDAD', 3], ['Cuaderno Universitario 100 hojas', 'UNIDAD', 2]] },
      { cliente: '0', metodo: 'EFECTIVO', diasAtras: 0, items: [['Bolígrafo Azul', 'UNIDAD', 5]] },
      { cliente: '7256789', metodo: 'QR', diasAtras: 1, items: [['Libro: Cien Años de Soledad', 'UNIDAD', 1], ['Libro: El Principito', 'UNIDAD', 1]] },
      { cliente: '9345670', metodo: 'EFECTIVO', diasAtras: 1, items: [['Regla Plástica 30 cm', 'UNIDAD', 4], ['Borrador de Nata', 'UNIDAD', 2]] },
      { cliente: '8123456', metodo: 'QR', diasAtras: 2, items: [['Colores de Madera x12', 'CAJA', 1]] },
      { cliente: '6456781', metodo: 'EFECTIVO', diasAtras: 3, items: [['Cuaderno Anillado A4', 'UNIDAD', 1], ['Cuaderno Universitario 100 hojas', 'UNIDAD', 1]] },
      { cliente: '0', metodo: 'EFECTIVO', diasAtras: 4, items: [['Lápiz Grafito HB', 'CAJA', 1]] },
      { cliente: '5678902', metodo: 'QR', diasAtras: 5, items: [['Diccionario Escolar Ilustrado', 'UNIDAD', 1], ['Libro: El Principito', 'UNIDAD', 2]] },
      { cliente: '7256789', metodo: 'EFECTIVO', diasAtras: 6, items: [['Marcador Permanente Negro', 'UNIDAD', 3], ['Regla Plástica 30 cm', 'UNIDAD', 2]] },
      { cliente: '4567893', metodo: 'EFECTIVO', diasAtras: 7, items: [['Libro: Física Universitaria', 'UNIDAD', 1]] },
      { cliente: '9345670', metodo: 'QR', diasAtras: 8, items: [['Bolígrafo Azul', 'CAJA', 1], ['Lápiz Rojo', 'UNIDAD', 3]] },
      { cliente: '6456781', metodo: 'EFECTIVO', diasAtras: 9, items: [['Resma de Papel Bond Carta', 'UNIDAD', 2], ['Lápiz Grafito HB', 'UNIDAD', 5]] },
      { cliente: '5678902', metodo: 'EFECTIVO', diasAtras: 10, items: [['Libro: Álgebra de Baldor', 'UNIDAD', 1], ['Diccionario Escolar Ilustrado', 'UNIDAD', 1]] },
      { cliente: '0', metodo: 'QR', diasAtras: 11, items: [['Colores de Madera x12', 'UNIDAD', 2], ['Borrador de Nata', 'UNIDAD', 3]] },
      { cliente: '4567893', metodo: 'EFECTIVO', diasAtras: 12, items: [['Libro: Cien Años de Soledad', 'UNIDAD', 2], ['Cuaderno Anillado A4', 'UNIDAD', 1]] }
    ];

    let indiceVendedor = 0;
    for (const venta of ventas) {
      const usuarioId = idVendedores[indiceVendedor % idVendedores.length];
      indiceVendedor += 1;

      // Se arma el detalle calculando precios y unidades a partir del producto real.
      const detalle = [];
      let subtotal = 0;
      for (const [nombreId, presentacion, cantidad] of venta.items) {
        const [prod] = await conexion.query(
          'SELECT unidades_por_caja, precio_venta, precio_venta_caja FROM productos WHERE nombre_id = ?',
          [nombreId]
        );
        const esCaja = presentacion === 'CAJA';
        const precioUnitario = esCaja ? prod[0].precio_venta_caja : prod[0].precio_venta;
        const unidadesTotales = esCaja ? cantidad * prod[0].unidades_por_caja : cantidad;

        detalle.push({ nombreId, presentacion, cantidad, unidadesTotales, precioUnitario });
        subtotal += Number(precioUnitario) * Number(cantidad);
      }

      const [resVenta] = await conexion.query(
        `INSERT INTO ventas (cliente_id, usuario_id, fecha, metodo_pago, estado, subtotal, total)
         VALUES (?, ?, NOW() - INTERVAL ? DAY, ?, 'COMPLETADA', ?, ?)`,
        [idCliente[venta.cliente], usuarioId, venta.diasAtras, venta.metodo, subtotal, subtotal]
      );
      const ventaId = resVenta.insertId;

      for (const linea of detalle) {
        await conexion.query(
          `INSERT INTO detalle_ventas
             (venta_id, nombre_id, presentacion, cantidad, unidades_totales, precio_unitario)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [ventaId, linea.nombreId, linea.presentacion, linea.cantidad, linea.unidadesTotales, linea.precioUnitario]
        );

        await conexion.query(
          'UPDATE productos SET stock_unidades = stock_unidades - ? WHERE nombre_id = ?',
          [linea.unidadesTotales, linea.nombreId]
        );
      }
    }

    console.log('\n✔ Datos de ejemplo cargados correctamente.\n');
    console.log(`  Resumen: ${proveedores.length} proveedores, ${productosCreados.length} productos, ${ventas.length} ventas.\n`);
    console.log('  Credenciales de acceso:');
    console.log(`    DUEÑO     -> usuario: ${CREDENCIALES.dueno.username}   contraseña: ${CREDENCIALES.dueno.password}`);
    console.log(`    EMPLEADO  -> usuario: ${CREDENCIALES.empleado.username}   contraseña: ${CREDENCIALES.empleado.password}\n`);
  } catch (error) {
    console.error('✖ Error al cargar los datos:', error.message);
    process.exitCode = 1;
  } finally {
    conexion.release();
    await pool.end();
  }
}

sembrar();
