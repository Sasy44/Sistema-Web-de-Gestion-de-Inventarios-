/**
 * controllers/compraController.js
 * Registro de compras/ingresos al almacén desde el módulo de proveedores.
 */
const CompraModel = require('../models/CompraModel');
const ProductoModel = require('../models/ProductoModel');
const ProveedorModel = require('../models/ProveedorModel');

module.exports = {
  /** Registra una compra y actualiza el stock (en transacción). */
  async registrar(req, res, next) {
    const nit = req.params.nit;
    try {
      const proveedor = await ProveedorModel.obtener(nit);
      if (!proveedor) {
        req.session.flash = { error: 'El proveedor no existe.' };
        return res.redirect('/proveedores');
      }

      const nombreId = (req.body.nombre_id || '').trim();
      const presentacion = req.body.presentacion === 'CAJA' ? 'CAJA' : 'UNIDAD';
      const cantidad = Number(req.body.cantidad);
      const costo = Number(req.body.costo);
      const upcBody = req.body.unidades_por_caja ? Number(req.body.unidades_por_caja) : null;
      const nroDocumento = (req.body.nro_documento || '').trim();
      const observaciones = (req.body.observaciones || '').trim();

      const errores = [];
      if (!nombreId) errores.push('Debes seleccionar un producto.');
      if (!Number.isInteger(cantidad) || cantidad <= 0) errores.push('La cantidad debe ser un entero mayor a 0.');
      if (Number.isNaN(costo) || costo < 0) errores.push('El costo debe ser mayor o igual a 0.');

      const producto = nombreId ? await ProductoModel.obtener(nombreId) : null;
      if (nombreId && !producto) errores.push('El producto seleccionado no existe.');

      let unidadesTotales = cantidad;
      let costoPorUnidad = costo;

      if (producto) {
        if (presentacion === 'CAJA') {
          // Se usa el valor indicado en el formulario o, si no, el configurado
          // en el producto. Así siempre hay dónde indicar las unidades por caja.
          const upc = upcBody && Number.isInteger(upcBody) && upcBody > 0
            ? upcBody
            : producto.unidades_por_caja;
          if (!upc) {
            errores.push(`Indica las unidades por caja para registrar la compra de "${producto.nombre}" por CAJA.`);
          } else {
            unidadesTotales = cantidad * upc;
            costoPorUnidad = costo / upc;
          }
        }
      }

      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect(`/proveedores/${encodeURIComponent(nit)}/productos`);
      }

      // La compra se registra para el proveedor dueño del producto (así el
      // producto sigue perteneciendo a su proveedor aunque se compre desde otra
      // pantalla); si el producto no tiene proveedor se usa el de la página.
      const proveedorNit = producto.proveedor_nit || nit;

      await CompraModel.registrar({
        proveedor_nit: proveedorNit,
        usuario_id: req.session.usuario.id,
        nombre_id: nombreId,
        nro_documento: nroDocumento,
        presentacion,
        cantidad,
        unidades_totales: unidadesTotales,
        costo_unitario: costo,
        costo_por_unidad: costoPorUnidad,
        observaciones
      });

      req.session.flash = {
        exito: `Compra registrada: +${unidadesTotales} unidades de "${producto.nombre}".`
      };
      return res.redirect(`/proveedores/${encodeURIComponent(nit)}/productos`);
    } catch (error) {
      return next(error);
    }
  }
};
