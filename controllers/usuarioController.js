/**
 * controllers/usuarioController.js
 * Gestión de usuarios (personal) - exclusivo del rol DUEÑO.
 */
const bcrypt = require('bcryptjs');
const UsuarioModel = require('../models/UsuarioModel');

const ROLES = ['DUEÑO', 'EMPLEADO'];

/** Valida los datos del usuario. `esNuevo` exige contraseña. */
async function validarUsuario(body, esNuevo, idActual = null) {
  const errores = [];
  const datos = {
    rol: ROLES.includes(body.rol) ? body.rol : 'EMPLEADO',
    ci: (body.ci || '').trim(),
    nombres: (body.nombres || '').trim(),
    apellidos: (body.apellidos || '').trim(),
    telefono: (body.telefono || '').trim(),
    email: (body.email || '').trim(),
    direccion: (body.direccion || '').trim(),
    username: (body.username || '').trim()
  };
  const password = body.password || '';

  if (!datos.ci) errores.push('El CI es obligatorio.');
  if (!datos.nombres) errores.push('Los nombres son obligatorios.');
  if (!datos.apellidos) errores.push('Los apellidos son obligatorios.');
  if (!datos.username) errores.push('El nombre de usuario es obligatorio.');
  if (esNuevo && password.length < 6) errores.push('La contraseña debe tener al menos 6 caracteres.');
  if (!esNuevo && password && password.length < 6) errores.push('La nueva contraseña debe tener al menos 6 caracteres.');
  if (datos.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email)) {
    errores.push('El correo electrónico no es válido.');
  }

  if (datos.username && await UsuarioModel.existeUsername(datos.username, idActual)) {
    errores.push('El nombre de usuario ya está en uso.');
  }
  if (datos.ci && await UsuarioModel.existeCi(datos.ci, idActual)) {
    errores.push('El CI ya está registrado.');
  }

  return { datos, password, errores };
}

module.exports = {
  async listar(req, res, next) {
    try {
      const usuarios = await UsuarioModel.listar();
      res.render('usuarios/index', { titulo: 'Usuarios', usuarios });
    } catch (error) {
      next(error);
    }
  },

  formNuevo(req, res) {
    res.render('usuarios/form', {
      titulo: 'Nuevo usuario',
      usuarioEditar: null,
      roles: ROLES,
      accion: '/usuarios'
    });
  },

  async crear(req, res, next) {
    try {
      const { datos, password, errores } = await validarUsuario(req.body, true);
      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect('/usuarios/nuevo');
      }
      datos.password_hash = await bcrypt.hash(password, 10);
      await UsuarioModel.crear(datos);
      req.session.flash = { exito: 'Usuario creado correctamente.' };
      return res.redirect('/usuarios');
    } catch (error) {
      return next(error);
    }
  },

  async formEditar(req, res, next) {
    try {
      const usuario = await UsuarioModel.obtenerPorId(Number(req.params.id));
      if (!usuario) {
        return res.status(404).render('errors/404', { titulo: 'Usuario no encontrado', mensaje: 'El usuario solicitado no existe.' });
      }
      res.render('usuarios/form', {
        titulo: `Editar: ${usuario.nombres} ${usuario.apellidos}`,
        usuarioEditar: usuario,
        roles: ROLES,
        accion: `/usuarios/${usuario.id}/editar`
      });
    } catch (error) {
      next(error);
    }
  },

  async actualizar(req, res, next) {
    try {
      const id = Number(req.params.id);
      const { datos, password, errores } = await validarUsuario(req.body, false, id);
      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect(`/usuarios/${id}/editar`);
      }
      if (password) {
        datos.password_hash = await bcrypt.hash(password, 10);
      }
      await UsuarioModel.actualizar(id, datos);
      req.session.flash = { exito: 'Usuario actualizado correctamente.' };
      return res.redirect('/usuarios');
    } catch (error) {
      return next(error);
    }
  },

  async desactivar(req, res, next) {
    try {
      const id = Number(req.params.id);

      if (id === req.session.usuario.id) {
        req.session.flash = { error: 'No puedes desactivar tu propia cuenta.' };
        return res.redirect('/usuarios');
      }

      const objetivo = await UsuarioModel.obtenerPorId(id);
      if (objetivo && objetivo.rol === 'DUEÑO' && objetivo.activo) {
        const duenosActivos = await UsuarioModel.contarDuenosActivos();
        if (duenosActivos <= 1) {
          req.session.flash = { error: 'Debe existir al menos un usuario DUEÑO activo.' };
          return res.redirect('/usuarios');
        }
      }

      await UsuarioModel.cambiarActivo(id, 0);
      req.session.flash = { exito: 'Usuario desactivado.' };
      return res.redirect('/usuarios');
    } catch (error) {
      return next(error);
    }
  },

  async reactivar(req, res, next) {
    try {
      await UsuarioModel.cambiarActivo(Number(req.params.id), 1);
      req.session.flash = { exito: 'Usuario reactivado.' };
      return res.redirect('/usuarios');
    } catch (error) {
      return next(error);
    }
  }
};
