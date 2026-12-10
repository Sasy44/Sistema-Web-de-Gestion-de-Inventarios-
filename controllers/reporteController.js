/**
 * controllers/reporteController.js
 * Reportes: productos más vendidos y productos con bajo stock.
 */
const ReporteModel = require('../models/ReporteModel');
const ProductoModel = require('../models/ProductoModel');

module.exports = {
  /** Reporte de productos más vendidos con filtros por producto y mes/año. */
  async masVendidos(req, res, next) {
    try {
      const filtros = {
        producto: req.query.producto || '',
        mes: req.query.mes || '',
        anio: req.query.anio || ''
      };

      const [filas, productos] = await Promise.all([
        ReporteModel.masVendidos(filtros),
        ProductoModel.listar({ porPagina: 1000 })
      ]);

      const totalUnidades = filas.reduce((acc, f) => acc + Number(f.unidades), 0);
      const totalIngresos = filas.reduce((acc, f) => acc + Number(f.ingresos), 0);

      res.render('reportes/mas_vendidos', {
        titulo: 'Productos más vendidos',
        filas,
        productos: productos.filas,
        filtros,
        totalUnidades,
        totalIngresos
      });
    } catch (error) {
      next(error);
    }
  },

  /** Reporte de productos con bajo stock. */
  async bajoStock(req, res, next) {
    try {
      const filas = await ReporteModel.bajoStock();
      res.render('reportes/bajo_stock', {
        titulo: 'Productos con bajo stock',
        filas
      });
    } catch (error) {
      next(error);
    }
  }
};
