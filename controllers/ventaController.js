/**
 * controllers/ventaController.js
 * Registro de ventas (con carrito), listado, anulación y factura.
 */
const VentaModel = require('../models/VentaModel');
const ProductoModel = require('../models/ProductoModel');
const ClienteModel = require('../models/ClienteModel');

module.exports = {
  /** Listado de ventas con filtro por rango de fechas. */
  async listar(req, res, next) {
    try {
      const filtros = {
        desde: req.query.desde || '',
        hasta: req.query.hasta || '',
        pagina: Number(req.query.pagina) || 1,
        porPagina: 15
      };
      const resultado = await VentaModel.listar(filtros);
      res.render('ventas/index', {
        titulo: 'Ventas',
        ...resultado,
        filtros,
        totalPaginas: Math.max(1, Math.ceil(resultado.total / filtros.porPagina))
      });
    } catch (error) {
      next(error);
    }
  },

  /** Pantalla de nueva venta. */
  formNueva(req, res) {
    res.render('ventas/nueva', { titulo: 'Nueva venta', valores: {} });
  },

  /**
   * Autocompletado: devuelve el nombre del cliente registrado con ese CI/NIT.
   * Se usa al escribir el CI en la pantalla de nueva venta.
   */
  async buscarCliente(req, res, next) {
    try {
      const ciNit = (req.query.ci || '').trim();
      if (!ciNit) return res.json({ ok: true, encontrado: false });
      const cliente = await ClienteModel.buscarPorCiNit(ciNit);
      if (!cliente) return res.json({ ok: true, encontrado: false });
      return res.json({
        ok: true,
        encontrado: true,
        nombre: [cliente.nombres, cliente.apellidos].filter(Boolean).join(' ').trim()
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Registra la venta. Los precios y unidades se recalculan en el servidor
   * a partir de la base de datos (no se confía en lo enviado por el cliente).
   */
  async crear(req, res, next) {
    try {
      let itemsRecibidos = [];
      try {
        itemsRecibidos = JSON.parse(req.body.items || '[]');
      } catch (e) {
        itemsRecibidos = [];
      }

      let nombreCliente = (req.body.nombre_cliente || '').trim();
      let ciNit = (req.body.ci_nit || '').trim();
      const metodoPago = req.body.metodo_pago === 'QR' ? 'QR' : 'EFECTIVO';

      // Si el CI/NIT ya pertenece a un cliente registrado, se usa su nombre guardado.
      const clienteExistente = ciNit ? await ClienteModel.buscarPorCiNit(ciNit) : null;
      if (clienteExistente) {
        nombreCliente = [clienteExistente.nombres, clienteExistente.apellidos]
          .filter(Boolean).join(' ').trim() || nombreCliente;
      }

      const errores = [];
      if (!nombreCliente) errores.push('El nombre del cliente es obligatorio.');
      if (!Array.isArray(itemsRecibidos) || itemsRecibidos.length === 0) {
        errores.push('El carrito está vacío. Agrega al menos un producto.');
      }

      // Se validan y recalculan los ítems contra la base de datos.
      const items = [];
      if (Array.isArray(itemsRecibidos)) {
        for (const item of itemsRecibidos) {
          const nombreId = (item.nombre_id || '').trim();
          const presentacion = item.presentacion === 'CAJA' ? 'CAJA' : 'UNIDAD';
          const cantidad = Number(item.cantidad);

          if (!nombreId) { errores.push('Hay un producto inválido en el carrito.'); continue; }
          if (!Number.isInteger(cantidad) || cantidad <= 0) {
            errores.push(`La cantidad de "${nombreId}" debe ser un entero mayor a 0.`);
            continue;
          }

          const producto = await ProductoModel.obtener(nombreId);
          if (!producto || !producto.activo) {
            errores.push(`El producto "${nombreId}" no está disponible.`);
            continue;
          }

          let precioUnitario = producto.precio_venta;
          let unidadesTotales = cantidad;

          if (presentacion === 'CAJA') {
            if (!producto.unidades_por_caja || !producto.precio_venta_caja) {
              errores.push(`El producto "${producto.nombre}" no tiene precio/empaque de caja configurado.`);
              continue;
            }
            precioUnitario = producto.precio_venta_caja;
            unidadesTotales = cantidad * producto.unidades_por_caja;
          }

          if (producto.stock_unidades < unidadesTotales) {
            errores.push(`Stock insuficiente de "${producto.nombre}" (disponible: ${producto.stock_unidades}).`);
            continue;
          }

          items.push({
            nombre_id: nombreId,
            presentacion,
            cantidad,
            unidades_totales: unidadesTotales,
            precio_unitario: precioUnitario
          });
        }
      }

      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect('/ventas/nueva');
      }

      // Cliente existente o nuevo (si no hay CI/NIT se genera uno interno único).
      let clienteId;
      if (clienteExistente) {
        clienteId = clienteExistente.id;
      } else {
        if (!ciNit) ciNit = `SN-${Date.now()}`;
        clienteId = await ClienteModel.crear({
          ci_nit: ciNit,
          nombres: nombreCliente,
          apellidos: '',
          telefono: null
        });
      }

      const ventaId = await VentaModel.registrar({
        cliente_id: clienteId,
        usuario_id: req.session.usuario.id,
        metodo_pago: metodoPago,
        items
      });

      req.session.flash = { exito: 'Venta registrada correctamente.' };
      return res.redirect(`/ventas/${ventaId}/factura`);
    } catch (error) {
      // Errores de la transacción (por ejemplo, stock insuficiente) se muestran
      // al usuario sin romper la aplicación.
      req.session.flash = { error: error.message };
      return res.redirect('/ventas/nueva');
    }
  },

  /** Muestra la factura de una venta. */
  async factura(req, res, next) {
    try {
      const venta = await VentaModel.obtener(Number(req.params.id));
      if (!venta) {
        return res.status(404).render('errors/404', { titulo: 'Venta no encontrada', mensaje: 'La venta solicitada no existe.' });
      }
      const numeroFactura = 'F-' + String(venta.id).padStart(8, '0');
      res.render('ventas/factura', {
        titulo: `Factura ${numeroFactura}`,
        venta,
        numeroFactura,
        paginaImpresion: true
      });
    } catch (error) {
      next(error);
    }
  },

  /** Anula una venta y devuelve el stock. */
  async anular(req, res, next) {
    try {
      const id = Number(req.params.id);
      await VentaModel.anular(id);
      req.session.flash = { exito: `La venta #${id} fue anulada y el stock devuelto.` };
      return res.redirect('/ventas');
    } catch (error) {
      req.session.flash = { error: error.message };
      return res.redirect('/ventas');
    }
  }
};
