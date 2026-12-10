/**
 * routes/reporteRoutes.js
 * Rutas del módulo de reportes (exclusivas del DUEÑO).
 */
const express = require('express');
const router = express.Router();
const reporteController = require('../controllers/reporteController');

router.get('/mas-vendidos', reporteController.masVendidos);
router.get('/bajo-stock', reporteController.bajoStock);

module.exports = router;
