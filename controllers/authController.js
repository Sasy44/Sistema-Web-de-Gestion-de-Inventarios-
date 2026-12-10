/**
 * controllers/authController.js
 * Autenticación: inicio y cierre de sesión.
 */
const bcrypt = require('bcryptjs');
const UsuarioModel = require('../models/UsuarioModel');

module.exports = {
  /** Muestra el formulario de login. */
  mostrarLogin(req, res) {
    res.render('auth/login', { titulo: 'Iniciar sesión', paginaLogin: true });
  },

  /** Valida las credenciales y crea la sesión. */
  async procesarLogin(req, res, next) {
    const username = (req.body.username || '').trim();
    const password = req.body.password || '';

    try {
      if (!username || !password) {
        req.session.flash = { error: 'Debes ingresar tu usuario y contraseña.' };
        return res.redirect('/login');
      }

      const usuario = await UsuarioModel.buscarPorUsername(username);

      // La misma respuesta para usuario inexistente, inactivo o clave errónea
      // evita revelar información sobre las cuentas existentes.
      const valido = usuario && usuario.activo
        ? await bcrypt.compare(password, usuario.password_hash)
        : false;

      if (!usuario || !usuario.activo || !valido) {
        req.session.flash = { error: 'Usuario o contraseña incorrectos.' };
        return res.redirect('/login');
      }

      // Se guarda en sesión solo la información necesaria (sin el hash).
      req.session.usuario = {
        id: usuario.id,
        username: usuario.username,
        nombres: usuario.nombres,
        apellidos: usuario.apellidos,
        rol: usuario.rol
      };

      req.session.flash = { exito: `¡Bienvenido(a), ${usuario.nombres}!` };
      return res.redirect('/dashboard');
    } catch (error) {
      return next(error);
    }
  },

  /** Cierra la sesión del usuario. */
  cerrarSesion(req, res) {
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.redirect('/login');
    });
  }
};
