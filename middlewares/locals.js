/**
 * middlewares/locals.js
 * Expone variables comunes a todas las vistas (usuario de sesión,
 * mensajes flash y funciones utilitarias de formato).
 */

module.exports = (req, res, next) => {
  // Usuario autenticado (o null si es invitado).
  res.locals.usuario = (req.session && req.session.usuario) ? req.session.usuario : null;

  // Mensajes flash (se consumen una sola vez).
  res.locals.exito = req.session.flash ? req.session.flash.exito : null;
  res.locals.error = req.session.flash ? req.session.flash.error : null;
  if (req.session.flash) {
    delete req.session.flash;
  }

  // Variables generales de la interfaz.
  res.locals.tituloApp = 'Librería Rose';
  res.locals.rutaActual = req.path;

  // Utilidades de formato disponibles desde EJS.
  res.locals.formatearMoneda = (valor) => {
    const numero = Number(valor || 0);
    return 'Bs ' + numero.toFixed(2);
  };
  res.locals.formatearFecha = (fecha) => {
    if (!fecha) return '-';
    const d = new Date(fecha);
    if (Number.isNaN(d.getTime())) return String(fecha);
    return d.toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });
  };
  res.locals.formatearFechaCorta = (fecha) => {
    if (!fecha) return '-';
    const d = new Date(fecha);
    if (Number.isNaN(d.getTime())) return String(fecha);
    return d.toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };
  // Muestra el stock como "cajas + unidades" cuando el producto se maneja por
  // caja; si no, solo las unidades.
  res.locals.formatearStock = (unidades, unidadesPorCaja) => {
    const total = Number(unidades || 0);
    const upc = Number(unidadesPorCaja || 0);
    if (upc > 1) {
      return `${Math.floor(total / upc)} caja(s) + ${total % upc} u.`;
    }
    return `${total} u.`;
  };

  next();
};
