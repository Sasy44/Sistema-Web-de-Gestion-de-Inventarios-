/**
 * routes/dashboardRoutes.js
 * Ruta del panel principal (dashboard).
 */
const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');

router.get('/', dashboardController.index);

module.exports = router;
