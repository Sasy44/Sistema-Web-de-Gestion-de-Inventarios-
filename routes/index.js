/**
 * routes/index.js
 * Enrutador principal: monta cada módulo y aplica las protecciones
 * de sesión y de rol correspondientes.
 */
const express = require('express');
const router = express.Router();
const { requireAuth, requireRol } = require('../middlewares/auth');

// Redirección de la raíz según el estado de sesión.
router.get('/', (req, res) => {
  if (req.session && req.session.usuario) {
    return res.redirect('/dashboard');
  }
  return res.redirect('/login');
});

// Módulo público (login).
router.use('/', require('./authRoutes'));

// Módulos protegidos: todos requieren sesión iniciada.
router.use('/dashboard', requireAuth, require('./dashboardRoutes'));
router.use('/productos', requireAuth, require('./productoRoutes'));
router.use('/ventas', requireAuth, require('./ventaRoutes'));

// Módulos exclusivos del rol DUEÑO.
router.use('/proveedores', requireAuth, requireRol('DUEÑO'), require('./proveedorRoutes'));
router.use('/reportes', requireAuth, requireRol('DUEÑO'), require('./reporteRoutes'));
router.use('/usuarios', requireAuth, requireRol('DUEÑO'), require('./usuarioRoutes'));

module.exports = router;
