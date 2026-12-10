/**
 * models/ProductoModel.js
 * Acceso a datos de la tabla `productos` y de `categorias`.
 * En `productos`, `nombre_id` es el código técnico único (clave primaria) y
 * `nombre` es el nombre visible, que puede repetirse entre proveedores.
 * `proveedor_nit` indica el proveedor dueño del producto (NULL = Propio).
 */
const { pool } = require('../config/db');

/**
 * Genera un `nombre_id` técnico único a partir del nombre visible.
 * Si el nombre ya está en uso, se le agrega un sufijo numérico ("(2)", "(3)"…).
 * @param {string} nombre
 * @param {object} [conexion] conexión o pool donde consultar (por defecto el pool)
 */
async function generarNombreId(nombre, conexion = pool) {
  const base = (nombre || 'Producto').trim().slice(0, 90) || 'Producto';
  let candidato = base;
  let n = 1;
  for (;;) {
    const [filas] = await conexion.execute(
      'SELECT 1 FROM productos WHERE nombre_id = ? LIMIT 1',
      [candidato]
    );
    if (!filas.length) return candidato;
    n += 1;
    candidato = `${base} (${n})`;
  }
}

/** Construye el fragmento WHERE y los parámetros según los filtros. */
function construirFiltros({ busqueda, categoria_id, marca, proveedor_nit }) {
  const condiciones = [];
  const params = [];

  if (busqueda) {
    condiciones.push('(p.nombre LIKE ? OR p.nombre_id LIKE ? OR p.marca LIKE ? OR p.descripcion LIKE ?)');
    const like = `%${busqueda}%`;
    params.push(like, like, like, like);
  }
  if (categoria_id) {
    condiciones.push('p.categoria_id = ?');
    params.push(Number(categoria_id));
  }
  if (marca) {
    condiciones.push('p.marca = ?');
    params.push(marca);
  }
  if (proveedor_nit) {
    condiciones.push('p.proveedor_nit = ?');
    params.push(proveedor_nit);
  }

  const where = condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : '';
  return { where, params };
}

const ProductoModel = {
  /** Lista productos paginados aplicando filtros. */
  async listar(filtros = {}) {
    const pagina = Number(filtros.pagina) > 0 ? Number(filtros.pagina) : 1;
    const porPagina = Number(filtros.porPagina) > 0 ? Number(filtros.porPagina) : 10;
    const offset = (pagina - 1) * porPagina;
    const { where, params } = construirFiltros(filtros);

    const [filas] = await pool.execute(
      `SELECT p.*, c.nombre AS categoria_nombre, pr.razon_social AS proveedor_nombre
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         LEFT JOIN proveedores pr ON pr.nit = p.proveedor_nit
         ${where}
        ORDER BY p.nombre ASC, p.nombre_id ASC
        LIMIT ${porPagina} OFFSET ${offset}`,
      params
    );

    const [conteo] = await pool.execute(
      `SELECT COUNT(*) AS total FROM productos p ${where}`,
      params
    );

    return { filas, total: conteo[0].total, pagina, porPagina };
  },

  /** Obtiene un producto por su código técnico (`nombre_id`). */
  async obtener(nombreId) {
    const [filas] = await pool.execute(
      `SELECT p.*, c.nombre AS categoria_nombre, pr.razon_social AS proveedor_nombre
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         LEFT JOIN proveedores pr ON pr.nit = p.proveedor_nit
        WHERE p.nombre_id = ? LIMIT 1`,
      [nombreId]
    );
    return filas[0] || null;
  },

  /**
   * Busca un producto por su nombre visible y marca dentro de un mismo
   * proveedor. Si no se indica marca, se buscan productos sin marca.
   */
  async buscarPorNombreYProveedor(nombre, proveedorNit, marca = null) {
    const condiciones = ['p.nombre = ?'];
    const params = [nombre];
    if (proveedorNit) {
      condiciones.push('p.proveedor_nit = ?');
      params.push(proveedorNit);
    } else {
      condiciones.push('p.proveedor_nit IS NULL');
    }
    if (marca) {
      condiciones.push('p.marca = ?');
      params.push(marca);
    } else {
      condiciones.push("(p.marca IS NULL OR p.marca = '')");
    }
    const [filas] = await pool.execute(
      `SELECT p.*, c.nombre AS categoria_nombre
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
        WHERE ${condiciones.join(' AND ')}
        LIMIT 1`,
      params
    );
    return filas[0] || null;
  },

  /**
   * Crea un producto y devuelve el `nombre_id` generado.
   * El stock inicial normalmente es 0 (el stock ingresa por las compras).
   */
  async crear(datos) {
    const nombreId = datos.nombre_id || await generarNombreId(datos.nombre);
    await pool.execute(
      `INSERT INTO productos
         (nombre_id, nombre, marca, categoria_id, proveedor_nit, descripcion, unidades_por_caja,
          precio_compra, precio_venta, precio_venta_caja, stock_unidades, stock_minimo, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        nombreId,
        datos.nombre,
        datos.marca || null,
        datos.categoria_id,
        datos.proveedor_nit || null,
        datos.descripcion || null,
        datos.unidades_por_caja || null,
        datos.precio_compra || 0,
        datos.precio_venta,
        datos.precio_venta_caja || null,
        datos.stock_unidades || 0,
        datos.stock_minimo || 0
      ]
    );
    return nombreId;
  },

  /**
   * Actualiza un producto. El `nombre_id` (código técnico) no cambia; el
   * nombre visible sí puede editarse libremente.
   */
  async actualizar(nombreId, datos) {
    await pool.execute(
      `UPDATE productos
          SET nombre = ?, marca = ?, categoria_id = ?, descripcion = ?,
              unidades_por_caja = ?, precio_compra = ?, precio_venta = ?,
              precio_venta_caja = ?, stock_minimo = ?
        WHERE nombre_id = ?`,
      [
        datos.nombre,
        datos.marca || null,
        datos.categoria_id,
        datos.descripcion || null,
        datos.unidades_por_caja || null,
        datos.precio_compra || 0,
        datos.precio_venta,
        datos.precio_venta_caja || null,
        datos.stock_minimo || 0,
        nombreId
      ]
    );
  },

  /** Baja lógica del producto. */
  async cambiarActivo(nombreId, activo) {
    await pool.execute(
      'UPDATE productos SET activo = ? WHERE nombre_id = ?',
      [activo ? 1 : 0, nombreId]
    );
  },

  /** Lista las categorías disponibles. */
  async listarCategorias() {
    const [filas] = await pool.execute('SELECT * FROM categorias ORDER BY nombre ASC');
    return filas;
  },

  /** Crea una categoría (usada desde el formulario de productos). Reutiliza la existente. */
  async crearCategoria(nombre) {
    const limpio = (nombre || '').trim();
    const [existente] = await pool.execute(
      'SELECT id FROM categorias WHERE nombre = ? LIMIT 1',
      [limpio]
    );
    if (existente.length) return existente[0].id;
    const [res] = await pool.execute(
      'INSERT INTO categorias (nombre) VALUES (?)',
      [limpio]
    );
    return res.insertId;
  },

  /**
   * Lista las marcas guardadas en el catálogo `marcas`. Se unen además las
   * marcas existentes en productos por compatibilidad con datos previos.
   */
  async listarMarcas() {
    const [filas] = await pool.execute(
      `SELECT nombre AS marca FROM marcas
        UNION
       SELECT DISTINCT marca FROM productos WHERE marca IS NOT NULL AND marca <> ''
        ORDER BY marca ASC`
    );
    return filas.map((f) => f.marca);
  },

  /** Guarda una marca en el catálogo si todavía no existe. */
  async asegurarMarca(nombre) {
    const marca = (nombre || '').trim();
    if (!marca) return null;
    await pool.execute('INSERT IGNORE INTO marcas (nombre) VALUES (?)', [marca]);
    return marca;
  },

  /** Productos que pertenecen a un proveedor (con filtros). */
  async productosPorProveedor(nit, filtros = {}) {
    const condiciones = ['p.proveedor_nit = ?'];
    const params = [nit];

    if (filtros.busqueda) {
      condiciones.push('(p.nombre LIKE ? OR p.nombre_id LIKE ?)');
      params.push(`%${filtros.busqueda}%`, `%${filtros.busqueda}%`);
    }
    if (filtros.categoria_id) {
      condiciones.push('p.categoria_id = ?');
      params.push(Number(filtros.categoria_id));
    }
    if (filtros.marca) {
      condiciones.push('p.marca = ?');
      params.push(filtros.marca);
    }

    const [filas] = await pool.execute(
      `SELECT p.*, c.nombre AS categoria_nombre, pr.razon_social AS proveedor_nombre
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         LEFT JOIN proveedores pr ON pr.nit = p.proveedor_nit
        WHERE ${condiciones.join(' AND ')}
        ORDER BY p.nombre ASC`,
      params
    );
    return filas;
  },

  /** Búsqueda de productos para el carrito de ventas (autocompletado). */
  async buscarParaVenta(termino) {
    const like = `%${termino}%`;
    const [filas] = await pool.execute(
      `SELECT p.nombre_id, p.nombre, p.marca, p.precio_venta, p.precio_venta_caja,
              p.unidades_por_caja, p.stock_unidades, c.nombre AS categoria_nombre,
              pr.razon_social AS proveedor_nombre
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         LEFT JOIN proveedores pr ON pr.nit = p.proveedor_nit
        WHERE p.activo = 1
          AND (p.nombre LIKE ? OR p.marca LIKE ? OR p.nombre_id LIKE ?)
        ORDER BY p.nombre ASC
        LIMIT 15`,
      [like, like, like]
    );
    return filas;
  },

  /** Productos cuyo stock está en o por debajo del mínimo. */
  async stockBajo() {
    const [filas] = await pool.execute(
      `SELECT p.nombre_id, p.nombre, p.marca, p.stock_unidades, p.stock_minimo,
              p.unidades_por_caja,
              c.nombre AS categoria_nombre, pr.razon_social AS proveedor_nombre
         FROM productos p
         JOIN categorias c ON c.id = p.categoria_id
         LEFT JOIN proveedores pr ON pr.nit = p.proveedor_nit
        WHERE p.activo = 1 AND p.stock_unidades <= p.stock_minimo
        ORDER BY (CAST(p.stock_unidades AS SIGNED) - CAST(p.stock_minimo AS SIGNED)) ASC`
    );
    return filas;
  }
};

module.exports = ProductoModel;
