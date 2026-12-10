/**
 * models/VentaModel.js
 * Registro y anulación de ventas (cabecera `ventas` + `detalle_ventas`),
 * con control de stock dentro de transacciones.
 */
const { pool } = require('../config/db');

const VentaModel = {
  /**
   * Registra una venta completa en una sola transacción:
   *  1. Bloquea los productos (SELECT ... FOR UPDATE).
   *  2. Valida que exista stock suficiente.
   *  3. Inserta la cabecera y el detalle.
   *  4. Descuenta el stock.
   * Si algo falla, se hace rollback y se lanza el error.
   *
   * @param {Object} datos
   * @param {number} datos.cliente_id
   * @param {number} datos.usuario_id
   * @param {string} datos.metodo_pago  'EFECTIVO' | 'QR'
   * @param {Array}  datos.items  [{ nombre_id, presentacion, cantidad, unidades_totales, precio_unitario }]
   * @returns {number} id de la venta creada
   */
  async registrar(datos) {
    const conexion = await pool.getConnection();
    try {
      await conexion.beginTransaction();

      // Se ordenan los productos por nombre para reducir el riesgo de deadlocks.
      const items = [...datos.items].sort((a, b) => a.nombre_id.localeCompare(b.nombre_id));

      let subtotal = 0;

      for (const item of items) {
        const [filas] = await conexion.execute(
          'SELECT nombre_id, stock_unidades FROM productos WHERE nombre_id = ? FOR UPDATE',
          [item.nombre_id]
        );
        const producto = filas[0];
        if (!producto) {
          throw new Error(`El producto "${item.nombre_id}" no existe.`);
        }
        if (producto.stock_unidades < item.unidades_totales) {
          throw new Error(
            `Stock insuficiente para "${item.nombre_id}". ` +
            `Disponible: ${producto.stock_unidades}, solicitado: ${item.unidades_totales}.`
          );
        }
        subtotal += Number(item.precio_unitario) * Number(item.cantidad);
      }

      const total = subtotal;

      const [resVenta] = await conexion.execute(
        `INSERT INTO ventas (cliente_id, usuario_id, metodo_pago, estado, subtotal, total)
         VALUES (?, ?, ?, 'COMPLETADA', ?, ?)`,
        [datos.cliente_id, datos.usuario_id, datos.metodo_pago, subtotal, total]
      );
      const ventaId = resVenta.insertId;

      for (const item of items) {
        await conexion.execute(
          `INSERT INTO detalle_ventas
             (venta_id, nombre_id, presentacion, cantidad, unidades_totales, precio_unitario)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            ventaId,
            item.nombre_id,
            item.presentacion,
            item.cantidad,
            item.unidades_totales,
            item.precio_unitario
          ]
        );

        await conexion.execute(
          'UPDATE productos SET stock_unidades = stock_unidades - ? WHERE nombre_id = ?',
          [item.unidades_totales, item.nombre_id]
        );
      }

      await conexion.commit();
      return ventaId;
    } catch (error) {
      await conexion.rollback();
      throw error;
    } finally {
      conexion.release();
    }
  },

  /** Lista ventas con filtro por rango de fechas y paginación. */
  async listar({ desde = '', hasta = '', pagina = 1, porPagina = 15 } = {}) {
    const condiciones = [];
    const params = [];

    if (desde) {
      condiciones.push('DATE(v.fecha) >= ?');
      params.push(desde);
    }
    if (hasta) {
      condiciones.push('DATE(v.fecha) <= ?');
      params.push(hasta);
    }

    const where = condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : '';
    const offset = (Number(pagina) - 1) * Number(porPagina);

    const [filas] = await pool.execute(
      `SELECT v.id, v.fecha, v.metodo_pago, v.estado, v.total,
              CONCAT(cl.nombres, ' ', cl.apellidos) AS cliente,
              cl.ci_nit AS cliente_ci_nit,
              u.nombres AS usuario_nombre
         FROM ventas v
         JOIN clientes cl ON cl.id = v.cliente_id
         JOIN usuarios u ON u.id = v.usuario_id
         ${where}
        ORDER BY v.fecha DESC, v.id DESC
        LIMIT ${Number(porPagina)} OFFSET ${offset}`,
      params
    );

    const [conteo] = await pool.execute(
      `SELECT COUNT(*) AS total FROM ventas v ${where}`,
      params
    );

    return { filas, total: conteo[0].total, pagina: Number(pagina), porPagina: Number(porPagina) };
  },

  /** Obtiene una venta con su cabecera, cliente, usuario y detalle. */
  async obtener(id) {
    const [cab] = await pool.execute(
      `SELECT v.*, cl.ci_nit AS cliente_ci_nit, cl.nombres AS cliente_nombres,
              cl.apellidos AS cliente_apellidos, cl.telefono AS cliente_telefono,
              CONCAT(u.nombres, ' ', u.apellidos) AS vendedor
         FROM ventas v
         JOIN clientes cl ON cl.id = v.cliente_id
         JOIN usuarios u ON u.id = v.usuario_id
        WHERE v.id = ? LIMIT 1`,
      [id]
    );
    if (!cab[0]) return null;

    const [detalle] = await pool.execute(
      `SELECT d.*, p.nombre AS producto_nombre, p.marca AS producto_marca
         FROM detalle_ventas d
         LEFT JOIN productos p ON p.nombre_id = d.nombre_id
        WHERE d.venta_id = ?
        ORDER BY d.id ASC`,
      [id]
    );

    return { ...cab[0], detalle };
  },

  /**
   * Anula una venta: cambia el estado a ANULADA y devuelve el stock
   * de cada producto en una transacción.
   */
  async anular(id) {
    const conexion = await pool.getConnection();
    try {
      await conexion.beginTransaction();

      const [ventas] = await conexion.execute(
        'SELECT id, estado FROM ventas WHERE id = ? FOR UPDATE',
        [id]
      );
      if (!ventas[0]) {
        throw new Error('La venta no existe.');
      }
      if (ventas[0].estado === 'ANULADA') {
        throw new Error('La venta ya se encuentra anulada.');
      }

      const [detalle] = await conexion.execute(
        'SELECT nombre_id, unidades_totales FROM detalle_ventas WHERE venta_id = ?',
        [id]
      );

      for (const linea of detalle) {
        await conexion.execute(
          'UPDATE productos SET stock_unidades = stock_unidades + ? WHERE nombre_id = ?',
          [linea.unidades_totales, linea.nombre_id]
        );
      }

      await conexion.execute("UPDATE ventas SET estado = 'ANULADA' WHERE id = ?", [id]);

      await conexion.commit();
    } catch (error) {
      await conexion.rollback();
      throw error;
    } finally {
      conexion.release();
    }
  },

  /** Últimas ventas completadas (para el dashboard). */
  async ultimas(limite = 5) {
    const [filas] = await pool.execute(
      `SELECT v.id, v.fecha, v.total, v.metodo_pago, v.estado,
              CONCAT(cl.nombres, ' ', cl.apellidos) AS cliente
         FROM ventas v
         JOIN clientes cl ON cl.id = v.cliente_id
        ORDER BY v.fecha DESC, v.id DESC
        LIMIT ${Number(limite)}`
    );
    return filas;
  }
};

module.exports = VentaModel;
