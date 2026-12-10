/**
 * models/CompraModel.js
 * Registro de ingresos al almacén (tabla `compras`) y actualización
 * del stock en una única transacción.
 */
const { pool } = require('../config/db');

const CompraModel = {
  /**
   * Registra una compra y suma las unidades al stock del producto.
   * Todo se ejecuta dentro de una transacción: si algo falla, se deshace.
   * @param {Object} datos
   * @param {string} datos.proveedor_nit
   * @param {number} datos.usuario_id
   * @param {string} datos.nombre_id
   * @param {string} datos.nro_documento
   * @param {string} datos.presentacion   'UNIDAD' | 'CAJA'
   * @param {number} datos.cantidad
   * @param {number} datos.unidades_totales
   * @param {number} datos.costo_unitario      costo por presentación (1 unidad o 1 caja)
   * @param {number} [datos.costo_por_unidad]  costo real por unidad (para actualizar precio_compra)
   * @param {string} [datos.observaciones]
   */
  async registrar(datos) {
    const conexion = await pool.getConnection();
    try {
      await conexion.beginTransaction();

      // Se bloqueará el producto para evitar condiciones de carrera.
      const [producto] = await conexion.execute(
        'SELECT nombre_id FROM productos WHERE nombre_id = ? FOR UPDATE',
        [datos.nombre_id]
      );
      if (!producto[0]) {
        throw new Error('El producto indicado no existe.');
      }

      await conexion.execute(
        `INSERT INTO compras
           (proveedor_nit, usuario_id, nombre_id, nro_documento, presentacion,
            cantidad, unidades_totales, costo_unitario, observaciones)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          datos.proveedor_nit,
          datos.usuario_id,
          datos.nombre_id,
          datos.nro_documento || null,
          datos.presentacion,
          datos.cantidad,
          datos.unidades_totales,
          datos.costo_unitario,
          datos.observaciones || null
        ]
      );

      // Se incrementa el stock en las unidades totales y se actualiza el costo
      // por unidad del producto (costo_por_unidad = costo ÷ unidades por caja).
      const costoUnidad = datos.costo_por_unidad != null
        ? datos.costo_por_unidad
        : datos.costo_unitario;

      await conexion.execute(
        `UPDATE productos
            SET stock_unidades = stock_unidades + ?,
                precio_compra = ?
          WHERE nombre_id = ?`,
        [datos.unidades_totales, costoUnidad, datos.nombre_id]
      );

      await conexion.commit();
    } catch (error) {
      await conexion.rollback();
      throw error;
    } finally {
      conexion.release();
    }
  },

  /** Lista las compras realizadas a un proveedor. */
  async listarPorProveedor(nit, limite = 50) {
    const [filas] = await pool.execute(
      `SELECT co.*, u.nombres AS usuario_nombre, p.nombre AS producto_nombre
         FROM compras co
         JOIN usuarios u ON u.id = co.usuario_id
         LEFT JOIN productos p ON p.nombre_id = co.nombre_id
        WHERE co.proveedor_nit = ?
        ORDER BY co.fecha DESC, co.id DESC
        LIMIT ${Number(limite)}`,
      [nit]
    );
    return filas;
  },

  /** Historial de compras de un producto. */
  async listarPorProducto(nombreId, limite = 50) {
    const [filas] = await pool.execute(
      `SELECT co.*, pr.razon_social AS proveedor_nombre
         FROM compras co
         JOIN proveedores pr ON pr.nit = co.proveedor_nit
        WHERE co.nombre_id = ?
        ORDER BY co.fecha DESC, co.id DESC
        LIMIT ${Number(limite)}`,
      [nombreId]
    );
    return filas;
  }
};

module.exports = CompraModel;
