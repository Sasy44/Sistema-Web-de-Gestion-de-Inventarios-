/**
 * controllers/proveedorController.js
 * CRUD de proveedores y su sección "Productos que compramos".
 */
const ProveedorModel = require('../models/ProveedorModel');
const ProductoModel = require('../models/ProductoModel');
const CompraModel = require('../models/CompraModel');
const productoController = require('./productoController');

/** Valida los datos del formulario de proveedor. */
function validarProveedor(body) {
  const errores = [];
  const datos = {
    nit: (body.nit || '').trim(),
    razon_social: (body.razon_social || '').trim(),
    contacto: (body.contacto || '').trim(),
    telefono: (body.telefono || '').trim(),
    email: (body.email || '').trim(),
    direccion: (body.direccion || '').trim()
  };

  if (!datos.nit) errores.push('El NIT es obligatorio.');
  if (!datos.razon_social) errores.push('La razón social es obligatoria.');
  if (datos.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email)) {
    errores.push('El correo electrónico no es válido.');
  }
  return { datos, errores };
}

module.exports = {
  /** Listado de proveedores con búsqueda. */
  async listar(req, res, next) {
    try {
      const proveedores = await ProveedorModel.listar({
        busqueda: (req.query.busqueda || '').trim(),
        activo: req.query.activo || ''
      });
      res.render('proveedores/index', {
        titulo: 'Proveedores',
        proveedores,
        filtros: { busqueda: req.query.busqueda || '', activo: req.query.activo || '' }
      });
    } catch (error) {
      next(error);
    }
  },

  /** Formulario de creación. */
  formNuevo(req, res) {
    res.render('proveedores/form', {
      titulo: 'Nuevo proveedor',
      proveedor: null,
      accion: '/proveedores'
    });
  },

  /** Crea un proveedor. */
  async crear(req, res, next) {
    try {
      const { datos, errores } = validarProveedor(req.body);
      if (await ProveedorModel.obtener(datos.nit)) {
        errores.push('Ya existe un proveedor con ese NIT.');
      }
      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect('/proveedores/nuevo');
      }
      await ProveedorModel.crear(datos);
      req.session.flash = { exito: 'Proveedor registrado correctamente.' };
      return res.redirect('/proveedores');
    } catch (error) {
      return next(error);
    }
  },

  /** Formulario de edición. */
  async formEditar(req, res, next) {
    try {
      const proveedor = await ProveedorModel.obtener(req.params.nit);
      if (!proveedor) {
        return res.status(404).render('errors/404', { titulo: 'Proveedor no encontrado', mensaje: 'El proveedor solicitado no existe.' });
      }
      res.render('proveedores/form', {
        titulo: `Editar: ${proveedor.razon_social}`,
        proveedor,
        accion: `/proveedores/${encodeURIComponent(proveedor.nit)}/editar`
      });
    } catch (error) {
      next(error);
    }
  },

  /** Actualiza un proveedor. */
  async actualizar(req, res, next) {
    try {
      const nit = req.params.nit;
      const { datos, errores } = validarProveedor({ ...req.body, nit });
      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect(`/proveedores/${encodeURIComponent(nit)}/editar`);
      }
      await ProveedorModel.actualizar(nit, datos);
      req.session.flash = { exito: 'Proveedor actualizado correctamente.' };
      return res.redirect('/proveedores');
    } catch (error) {
      return next(error);
    }
  },

  /** Eliminación lógica. */
  async desactivar(req, res, next) {
    try {
      await ProveedorModel.cambiarActivo(req.params.nit, 0);
      req.session.flash = { exito: 'Proveedor desactivado.' };
      return res.redirect('/proveedores');
    } catch (error) {
      return next(error);
    }
  },

  /** Reactivación. */
  async reactivar(req, res, next) {
    try {
      await ProveedorModel.cambiarActivo(req.params.nit, 1);
      req.session.flash = { exito: 'Proveedor reactivado.' };
      return res.redirect('/proveedores');
    } catch (error) {
      return next(error);
    }
  },

  /** Sección "Productos que compramos" de un proveedor. */
  async productos(req, res, next) {
    try {
      const nit = req.params.nit;
      const proveedor = await ProveedorModel.obtener(nit);
      if (!proveedor) {
        return res.status(404).render('errors/404', { titulo: 'Proveedor no encontrado', mensaje: 'El proveedor solicitado no existe.' });
      }
      const filtros = {
        busqueda: (req.query.busqueda || '').trim(),
        categoria_id: req.query.categoria || '',
        marca: req.query.marca || ''
      };
      // `productosProveedor` es la lista sin filtros del propio proveedor y se
      // usa para sugerir nombres existentes en el formulario "Crear producto".
      const [productos, compras, categorias, marcas, productosProveedor] = await Promise.all([
        ProductoModel.productosPorProveedor(nit, filtros),
        CompraModel.listarPorProveedor(nit),
        ProductoModel.listarCategorias(),
        ProductoModel.listarMarcas(),
        ProductoModel.productosPorProveedor(nit, {})
      ]);

      res.render('proveedores/productos', {
        titulo: `Productos de ${proveedor.razon_social}`,
        proveedor,
        productos,
        compras,
        categorias,
        marcas,
        filtros,
        productosProveedor
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Crea el producto para ESTE proveedor y registra una compra inicial que
   * suma el stock indicado. Los productos quedan separados por proveedor, por
   * lo que un mismo nombre (p. ej. "taza") puede existir en varios proveedores
   * como registros distintos. Si el proveedor ya tiene un producto con el mismo
   * nombre y marca, se reutiliza ese registro y solo se agrega stock (sin pedir
   * categoría, precios ni stock mínimo).
   */
  async crearProducto(req, res, next) {
    const nit = req.params.nit;
    try {
      const proveedor = await ProveedorModel.obtener(nit);
      if (!proveedor) {
        req.session.flash = { error: 'El proveedor no existe.' };
        return res.redirect('/proveedores');
      }

      // ¿El producto (nombre + marca) ya está en el stock de este proveedor?
      const nombre = (req.body.nombre || '').trim();
      const marca = productoController.normalizarMarca(req.body);
      let producto = nombre
        ? await ProductoModel.buscarPorNombreYProveedor(nombre, nit, marca)
        : null;
      const existente = Boolean(producto);

      const { datos, errores } = await productoController.validarProducto(req.body, { esExistente: existente });
      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect(`/proveedores/${encodeURIComponent(nit)}/productos`);
      }

      // Producto nuevo: se crea sin stock (el stock entra por la compra inicial).
      if (!producto) {
        const nombreId = await ProductoModel.crear({
          ...datos,
          proveedor_nit: nit,
          stock_unidades: 0
        });
        producto = { nombre_id: nombreId, nombre: datos.nombre };
      }

      // Compra inicial: suma el stock indicado al producto.
      const presentacion = req.body.presentacion_stock === 'CAJA' ? 'CAJA' : 'UNIDAD';
      const cantidad = Number(req.body.stock_inicial) || 0;
      const unidadesTotales = Number(datos.stock_unidades) || 0;
      const upc = datos.unidades_por_caja || producto.unidades_por_caja || null;
      const costoPresentacion = datos.precio_compra || producto.precio_compra || 0;
      const costoPorUnidad = presentacion === 'CAJA' && upc
        ? costoPresentacion / upc
        : costoPresentacion;

      if (unidadesTotales > 0) {
        await CompraModel.registrar({
          proveedor_nit: nit,
          usuario_id: req.session.usuario.id,
          nombre_id: producto.nombre_id,
          nro_documento: '',
          presentacion,
          cantidad,
          unidades_totales: unidadesTotales,
          costo_unitario: costoPresentacion,
          costo_por_unidad: costoPorUnidad,
          observaciones: 'Stock inicial'
        });
      }

      const detalleStock = unidadesTotales > 0 ? ` y se sumaron ${unidadesTotales} u. al stock` : '';
      req.session.flash = {
        exito: existente
          ? `El producto "${datos.nombre}" ya existía para ${proveedor.razon_social}${detalleStock}.`
          : `Producto "${datos.nombre}" creado para ${proveedor.razon_social}${detalleStock}.`
      };
      return res.redirect(`/proveedores/${encodeURIComponent(nit)}/productos`);
    } catch (error) {
      return next(error);
    }
  }
};
