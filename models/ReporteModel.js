/**
 * models/ReporteModel.js
 * Consultas agregadas para el dashboard y los reportes.
 */
const { pool } = require('../config/db');

const ReporteModel = {
  /** Resumen de tarjetas del dashboard. */
  async resumenDashboard() {
    const [inventario] = await pool.execute(
      `SELECT COUNT(*) AS total_productos,
              COALESCE(SUM(stock_unidades), 0) AS total_unidades,
              COALESCE(SUM(stock_unidades * precio_compra), 0) AS valor_inventario
         FROM productos
        WHERE activo = 1`
    );

    const [hoy] = await pool.execute(
      `SELECT COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS monto
         FROM ventas
        WHERE estado = 'COMPLETADA' AND DATE(fecha) = CURDATE()`
    );

    const [mes] = await pool.execute(
      `SELECT COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS monto
         FROM ventas
        WHERE estado = 'COMPLETADA'
          AND YEAR(fecha) = YEAR(CURDATE())
          AND MONTH(fecha) = MONTH(CURDATE())`
    );

    return {
      total_productos: inventario[0].total_productos,
      total_unidades: inventario[0].total_unidades,
      valor_inventario: inventario[0].valor_inventario,
      ventas_hoy_cantidad: hoy[0].cantidad,
      ventas_hoy_monto: hoy[0].monto,
      ventas_mes_cantidad: mes[0].cantidad,
      ventas_mes_monto: mes[0].monto
    };
  },

  /** Ventas agrupadas por día para un mes/año dados. */
  async ventasPorDia(anio, mes) {
    const [filas] = await pool.execute(
      `SELECT DAY(fecha) AS dia,
              COUNT(*) AS cantidad,
              COALESCE(SUM(total), 0) AS monto
         FROM ventas
        WHERE estado = 'COMPLETADA'
          AND YEAR(fecha) = ? AND MONTH(fecha) = ?
        GROUP BY DAY(fecha)
        ORDER BY dia ASC`,
      [anio, mes]
    );
    return filas;
  },

  /** Los N productos más vendidos (por unidades). */
  async topProductos(limite = 5) {
    const [filas] = await pool.execute(
      `SELECT d.nombre_id, p.nombre AS producto_nombre,
              SUM(d.unidades_totales) AS unidades,
              COALESCE(SUM(d.subtotal), 0) AS ingresos
         FROM detalle_ventas d
         JOIN ventas v ON v.id = d.venta_id
         LEFT JOIN productos p ON p.nombre_id = d.nombre_id
        WHERE v.estado = 'COMPLETADA'
        GROUP BY d.nombre_id, p.nombre
        ORDER BY unidades DESC
        LIMIT ${Number(limite)}`
    );
    return filas;
  },

  /**
   * Reporte de productos más vendidos con filtros por producto y por mes/año.
   */
  async masVendidos({ producto = '', mes = '', anio = '' } = {}) {
    const condiciones = ["v.estado = 'COMPLETADA'"];
    const params = [];

    if (producto) {
      condiciones.push('d.nombre_id = ?');
      params.push(producto);
    }
    if (anio) {
      condiciones.push('YEAR(v.fecha) = ?');
      params.push(Number(anio));
    }
    if (mes) {
      condiciones.push('MONTH(v.fecha) = ?');
      params.push(Number(mes));
    }

    const [filas] = await pool.execute(
      `SELECT d.nombre_id, p.nombre AS producto_nombre,
              SUM(d.cantidad) AS veces,
              SUM(d.unidades_totales) AS unidades,
              COALESCE(SUM(d.subtotal), 0) AS ingresos
         FROM detalle_ventas d
         JOIN ventas v ON v.id = d.venta_id
         LEFT JOIN productos p ON p.nombre_id = d.nombre_id
        WHERE ${condiciones.join(' AND ')}
        GROUP BY d.nombre_id, p.nombre
        ORDER BY unidades DESC, ingresos DESC`,
      params
    );
    return filas;
  },

  /**
   * Reporte de productos con bajo stock, incluyendo su proveedor.
   */
  async bajoStock() {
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

module.exports = ReporteModel;
