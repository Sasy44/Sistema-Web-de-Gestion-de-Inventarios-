/**
 * controllers/dashboardController.js
 * Panel principal informativo: tarjetas resumen, alertas de bajo stock,
 * gráfico de ventas por día, top de productos y últimas ventas.
 */
const ReporteModel = require('../models/ReporteModel');
const ProductoModel = require('../models/ProductoModel');
const VentaModel = require('../models/VentaModel');

module.exports = {
  async index(req, res, next) {
    try {
      const hoy = new Date();

      // Datos en paralelo para optimizar tiempos de respuesta.
      const [resumen, bajoStock, topProductos, ultimasVentas, ventasMes] = await Promise.all([
        ReporteModel.resumenDashboard(),
        ProductoModel.stockBajo(),
        ReporteModel.topProductos(5),
        VentaModel.ultimas(5),
        ReporteModel.ventasPorDia(hoy.getFullYear(), hoy.getMonth() + 1)
      ]);

      // Se completa la serie del mes actual (día 1 → último día) para el gráfico.
      const diasDelMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
      const mapaVentas = new Map(ventasMes.map((v) => [Number(v.dia), v]));

      const serieDias = [];
      const serieMontos = [];
      const etiquetas = [];
      for (let dia = 1; dia <= diasDelMes; dia += 1) {
        etiquetas.push(String(dia));
        const registro = mapaVentas.get(dia);
        serieDias.push(registro ? Number(registro.cantidad) : 0);
        serieMontos.push(registro ? Number(registro.monto) : 0);
      }

      res.render('dashboard/index', {
        titulo: 'Dashboard',
        resumen,
        bajoStock,
        topProductos,
        ultimasVentas,
        grafico: {
          etiquetas,
          cantidades: serieDias,
          montos: serieMontos,
          nombresProductos: topProductos.map((p) => p.producto_nombre),
          unidadesProductos: topProductos.map((p) => Number(p.unidades))
        },
        mesActual: hoy.toLocaleDateString('es-BO', { month: 'long', year: 'numeric' })
      });
    } catch (error) {
      next(error);
    }
  }
};
