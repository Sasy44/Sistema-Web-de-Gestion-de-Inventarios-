/**
 * routes/authRoutes.js
 * Rutas de autenticación (login / logout).
 */
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { soloInvitado, requireAuth } = require('../middlewares/auth');

router.get('/login', soloInvitado, authController.mostrarLogin);
router.post('/login', soloInvitado, authController.procesarLogin);
router.post('/logout', requireAuth, authController.cerrarSesion);

module.exports = router;
