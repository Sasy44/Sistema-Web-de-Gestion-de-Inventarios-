/**
 * middlewares/errorHandler.js
 * Manejo centralizado de errores: rutas no encontradas (404)
 * y errores internos del servidor (500).
 */

/**
 * Captura cualquier ruta que no coincida con ninguna definida.
 */
function notFound(req, res, next) {
  res.status(404).render('errors/404', {
    titulo: 'Página no encontrada',
    mensaje: 'La página que buscas no existe o fue movida.'
  });
}

/**
 * Manejo genérico de errores. Debe registrarse al final del stack.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  console.error('✖ Error interno:', err);
  const esAjax = req.xhr || (req.headers.accept || '').includes('application/json');

  if (esAjax) {
    return res.status(500).json({ ok: false, error: 'Error interno del servidor.' });
  }

  res.status(500).render('errors/500', {
    titulo: 'Error del servidor',
    mensaje: process.env.NODE_ENV === 'production'
      ? 'Ocurrió un error inesperado. Intenta nuevamente.'
      : err.message
  });
}

module.exports = { notFound, errorHandler };
