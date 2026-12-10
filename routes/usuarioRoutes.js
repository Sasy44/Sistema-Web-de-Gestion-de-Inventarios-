/**
 * routes/usuarioRoutes.js
 * Rutas de la gestión de usuarios (exclusivas del DUEÑO).
 */
const express = require('express');
const router = express.Router();
const usuarioController = require('../controllers/usuarioController');

router.get('/', usuarioController.listar);
router.get('/nuevo', usuarioController.formNuevo);
router.post('/', usuarioController.crear);
router.get('/:id/editar', usuarioController.formEditar);
router.post('/:id/editar', usuarioController.actualizar);
router.post('/:id/desactivar', usuarioController.desactivar);
router.post('/:id/reactivar', usuarioController.reactivar);

module.exports = router;
