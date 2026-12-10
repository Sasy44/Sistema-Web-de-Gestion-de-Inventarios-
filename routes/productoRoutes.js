/**
 * routes/productoRoutes.js
 * Rutas del módulo de productos. La consulta es accesible por ambos roles;
 * la creación, edición y desactivación son exclusivas del DUEÑO.
 */
const express = require('express');
const router = express.Router();
const productoController = require('../controllers/productoController');
const { requireRol } = require('../middlewares/auth');

// Búsqueda para el carrito de ventas (debe ir antes de /:nombre).
router.get('/api/buscar', productoController.buscarApi);

// Consulta (ambos roles).
router.get('/', productoController.listar);
router.get('/nuevo', requireRol('DUEÑO'), productoController.formNuevo);
router.post('/', requireRol('DUEÑO'), productoController.crear);

router.get('/:nombre', productoController.detalle);
router.get('/:nombre/editar', requireRol('DUEÑO'), productoController.formEditar);
router.post('/:nombre/editar', requireRol('DUEÑO'), productoController.actualizar);
router.post('/:nombre/desactivar', requireRol('DUEÑO'), productoController.desactivar);
router.post('/:nombre/reactivar', requireRol('DUEÑO'), productoController.reactivar);

module.exports = router;
