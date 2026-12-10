/**
 * middlewares/auth.js
 * Middlewares de autenticación y autorización por rol.
 */

/**
 * Exige que exista una sesión iniciada. Si no, redirige al login.
 */
function requireAuth(req, res, next) {
  if (req.session && req.session.usuario) {
    return next();
  }
  req.session.flash = { error: 'Debes iniciar sesión para acceder a esta sección.' };
  return res.redirect('/login');
}

/**
 * Restringe el acceso a determinados roles.
 * Uso: requireRol('DUEÑO') o requireRol('DUEÑO', 'EMPLEADO')
 */
function requireRol(...roles) {
  return (req, res, next) => {
    if (!req.session || !req.session.usuario) {
      req.session.flash = { error: 'Debes iniciar sesión para continuar.' };
      return res.redirect('/login');
    }
    if (roles.includes(req.session.usuario.rol)) {
      return next();
    }
    res.status(403).render('errors/403', {
      titulo: 'Acceso denegado',
      mensaje: 'No tienes permisos para acceder a esta sección.'
    });
  };
}

/**
 * Evita que un usuario ya autenticado vuelva a ver el formulario de login.
 */
function soloInvitado(req, res, next) {
  if (req.session && req.session.usuario) {
    return res.redirect('/dashboard');
  }
  next();
}

module.exports = { requireAuth, requireRol, soloInvitado };
