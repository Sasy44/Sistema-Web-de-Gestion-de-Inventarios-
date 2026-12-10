/**
 * routes/ventaRoutes.js
 * Rutas del módulo de ventas y de la factura.
 */
const express = require('express');
const router = express.Router();
const ventaController = require('../controllers/ventaController');

router.get('/', ventaController.listar);
router.get('/nueva', ventaController.formNueva);
// Autocompletado de cliente por CI/NIT (debe ir antes de /:id/...).
router.get('/api/cliente', ventaController.buscarCliente);
router.post('/', ventaController.crear);
router.get('/:id/factura', ventaController.factura);
router.post('/:id/anular', ventaController.anular);

module.exports = router;
