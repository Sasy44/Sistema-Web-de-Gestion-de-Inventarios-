/**
 * routes/proveedorRoutes.js
 * Rutas del módulo de proveedores y de las compras asociadas.
 */
const express = require('express');
const router = express.Router();
const proveedorController = require('../controllers/proveedorController');
const compraController = require('../controllers/compraController');

router.get('/', proveedorController.listar);
router.get('/nuevo', proveedorController.formNuevo);
router.post('/', proveedorController.crear);

router.get('/:nit/productos', proveedorController.productos);
router.post('/:nit/productos', proveedorController.crearProducto); // crear producto desde el proveedor
router.post('/:nit/compras', compraController.registrar);

router.get('/:nit/editar', proveedorController.formEditar);
router.post('/:nit/editar', proveedorController.actualizar);
router.post('/:nit/desactivar', proveedorController.desactivar);
router.post('/:nit/reactivar', proveedorController.reactivar);

module.exports = router;
