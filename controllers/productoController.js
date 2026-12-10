/**
 * controllers/productoController.js
 * CRUD de productos, filtros de búsqueda y búsqueda para el carrito.
 */
const ProductoModel = require('../models/ProductoModel');
const ProveedorModel = require('../models/ProveedorModel');
const CompraModel = require('../models/CompraModel');

/**
 * Normaliza la marca del formulario: puede venir del catálogo, de una marca
 * nueva o del valor especial "__otra__". Devuelve la marca o null.
 */
function normalizarMarca(body) {
  let marca = (body.marca || '').trim();
  const marcaNueva = (body.marca_nueva || '').trim();
  if (marca === '__otra__' || (!marca && marcaNueva)) marca = marcaNueva;
  return marca || null;
}

/**
 * Normaliza y valida los datos recibidos del formulario de producto.
 * Cuando `esExistente` es true (el producto ya está en el stock del proveedor)
 * no se exige categoría ni precio de venta, ya que solo se cargará stock.
 * Devuelve { datos, errores }.
 */
async function validarProducto(body, { esExistente = false } = {}) {
  const errores = [];
  const nombre = (body.nombre || '').trim();
  const proveedorNit = (body.proveedor_nit || '').trim() || null;
  const descripcion = (body.descripcion || '').trim();
  const unidadesPorCaja = body.unidades_por_caja ? Number(body.unidades_por_caja) : null;
  const precioCompra = body.precio_compra !== undefined && body.precio_compra !== '' ? Number(body.precio_compra) : 0;
  const precioVenta = body.precio_venta !== '' && body.precio_venta !== undefined ? Number(body.precio_venta) : NaN;
  const precioVentaCaja = body.precio_venta_caja ? Number(body.precio_venta_caja) : null;
  const stockMinimo = body.stock_minimo ? Number(body.stock_minimo) : 0;

  // Marca: puede elegirse del catálogo o registrarse una nueva.
  const marca = normalizarMarca(body);
  if (marca) await ProductoModel.asegurarMarca(marca);

  if (!nombre) errores.push('El nombre del producto es obligatorio.');
  if (nombre.length > 100) errores.push('El nombre no puede superar los 100 caracteres.');

  // Categoría: puede venir de un select o crearse una nueva. Solo es
  // obligatoria para productos nuevos.
  let categoriaId = body.categoria_id ? Number(body.categoria_id) : null;
  const categoriaNueva = (body.categoria_nueva || '').trim();
  if (!categoriaId && categoriaNueva) {
    categoriaId = await ProductoModel.crearCategoria(categoriaNueva);
  }
  if (!esExistente && !categoriaId) errores.push('Debes seleccionar o crear una categoría.');

  if (unidadesPorCaja !== null && (!Number.isInteger(unidadesPorCaja) || unidadesPorCaja <= 0)) {
    errores.push('Las unidades por caja deben ser un número entero mayor a 0.');
  }
  if (!esExistente && (Number.isNaN(precioVenta) || precioVenta < 0)) {
    errores.push('El precio de venta por unidad es obligatorio y debe ser mayor o igual a 0.');
  }
  if (precioCompra < 0) errores.push('El precio de compra no puede ser negativo.');
  if (precioVentaCaja !== null && precioVentaCaja < 0) errores.push('El precio de venta por caja no puede ser negativo.');
  if (stockMinimo < 0) errores.push('El stock mínimo no puede ser negativo.');

  // Stock inicial: se ingresa por UNIDAD o por CAJA (obligatorio elegir una).
  const presentacionStock = body.presentacion_stock === 'CAJA' ? 'CAJA' : 'UNIDAD';
  const cantidadStock = body.stock_inicial !== undefined && body.stock_inicial !== ''
    ? Number(body.stock_inicial)
    : 0;
  let stockUnidades = 0;
  if (!Number.isInteger(cantidadStock) || cantidadStock < 0) {
    errores.push('La cantidad de stock inicial debe ser un número entero mayor o igual a 0.');
  } else if (presentacionStock === 'CAJA' && cantidadStock > 0) {
    if (!unidadesPorCaja) {
      errores.push('Para ingresar el stock inicial por CAJA debes indicar las unidades por caja.');
    } else {
      stockUnidades = cantidadStock * unidadesPorCaja;
    }
  } else {
    stockUnidades = cantidadStock;
  }

  return {
    errores,
    datos: {
      nombre,
      proveedor_nit: proveedorNit,
      marca: marca || null,
      categoria_id: categoriaId,
      descripcion: descripcion || null,
      unidades_por_caja: unidadesPorCaja,
      precio_compra: precioCompra,
      precio_venta: precioVenta,
      precio_venta_caja: precioVentaCaja,
      stock_unidades: stockUnidades,
      stock_minimo: stockMinimo
    }
  };
}

/**
 * URL a la que volver tras guardar o eliminar un producto. Si el producto
 * pertenece a un proveedor, se vuelve a la página de ese proveedor; si no,
 * al listado general de productos.
 */
function destinoProducto(producto) {
  if (producto && producto.proveedor_nit) {
    return `/proveedores/${encodeURIComponent(producto.proveedor_nit)}/productos`;
  }
  return '/productos';
}

module.exports = {
  // Se exponen para reutilizarlas al crear productos desde el módulo de proveedores.
  validarProducto,
  normalizarMarca,

  /** Listado con filtros y paginación. */
  async listar(req, res, next) {
    try {
      const filtros = {
        busqueda: (req.query.busqueda || '').trim(),
        categoria_id: req.query.categoria || '',
        marca: req.query.marca || '',
        proveedor_nit: req.query.proveedor || '',
        pagina: Number(req.query.pagina) || 1,
        porPagina: 10
      };

      const [resultado, categorias, marcas, proveedores] = await Promise.all([
        ProductoModel.listar(filtros),
        ProductoModel.listarCategorias(),
        ProductoModel.listarMarcas(),
        ProveedorModel.listarActivos()
      ]);

      res.render('productos/index', {
        titulo: 'Productos',
        ...resultado,
        filtros,
        categorias,
        marcas,
        proveedores,
        totalPaginas: Math.max(1, Math.ceil(resultado.total / filtros.porPagina))
      });
    } catch (error) {
      next(error);
    }
  },

  /** Formulario de creación. */
  async formNuevo(req, res, next) {
    try {
      const [categorias, marcas] = await Promise.all([
        ProductoModel.listarCategorias(),
        ProductoModel.listarMarcas()
      ]);
      res.render('productos/form', {
        titulo: 'Nuevo producto',
        producto: null,
        categorias,
        marcas,
        volver: '/productos',
        accion: '/productos'
      });
    } catch (error) {
      next(error);
    }
  },

  /** Crea un producto (sin proveedor ⇒ queda como "Propio"). */
  async crear(req, res, next) {
    try {
      const { datos, errores } = await validarProducto(req.body);
      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect('/productos/nuevo');
      }

      await ProductoModel.crear(datos);
      req.session.flash = { exito: `Producto "${datos.nombre}" creado correctamente.` };
      return res.redirect('/productos');
    } catch (error) {
      return next(error);
    }
  },

  /** Detalle de un producto con su historial de compras. */
  async detalle(req, res, next) {
    try {
      const nombre = decodeURIComponent(req.params.nombre);
      const producto = await ProductoModel.obtener(nombre);
      if (!producto) {
        return res.status(404).render('errors/404', { titulo: 'Producto no encontrado', mensaje: 'El producto solicitado no existe.' });
      }
      const compras = await CompraModel.listarPorProducto(nombre);
      res.render('productos/detalle', { titulo: producto.nombre, producto, compras });
    } catch (error) {
      next(error);
    }
  },

  /** Formulario de edición. */
  async formEditar(req, res, next) {
    try {
      const nombre = decodeURIComponent(req.params.nombre);
      const producto = await ProductoModel.obtener(nombre);
      if (!producto) {
        return res.status(404).render('errors/404', { titulo: 'Producto no encontrado', mensaje: 'El producto solicitado no existe.' });
      }
      const [categorias, marcas] = await Promise.all([
        ProductoModel.listarCategorias(),
        ProductoModel.listarMarcas()
      ]);
      res.render('productos/form', {
        titulo: `Editar: ${producto.nombre}`,
        producto,
        categorias,
        marcas,
        volver: destinoProducto(producto),
        accion: `/productos/${encodeURIComponent(producto.nombre_id)}/editar`
      });
    } catch (error) {
      next(error);
    }
  },

  /** Actualiza un producto. */
  async actualizar(req, res, next) {
    try {
      const nombreOriginal = decodeURIComponent(req.params.nombre);
      const { datos, errores } = await validarProducto(req.body);

      if (errores.length) {
        req.session.flash = { error: errores.join(' ') };
        return res.redirect(`/productos/${encodeURIComponent(nombreOriginal)}/editar`);
      }

      await ProductoModel.actualizar(nombreOriginal, datos);
      req.session.flash = { exito: 'Producto actualizado correctamente.' };
      // Se vuelve al origen del producto (su proveedor o el listado general).
      return res.redirect(destinoProducto(await ProductoModel.obtener(nombreOriginal)));
    } catch (error) {
      return next(error);
    }
  },

  /** Eliminación lógica. */
  async desactivar(req, res, next) {
    try {
      const nombreId = decodeURIComponent(req.params.nombre);
      const producto = await ProductoModel.obtener(nombreId);
      await ProductoModel.cambiarActivo(nombreId, 0);
      req.session.flash = { exito: `Producto "${producto ? producto.nombre : nombreId}" desactivado.` };
      return res.redirect(destinoProducto(producto));
    } catch (error) {
      return next(error);
    }
  },

  /** Reactivación. */
  async reactivar(req, res, next) {
    try {
      const nombreId = decodeURIComponent(req.params.nombre);
      const producto = await ProductoModel.obtener(nombreId);
      await ProductoModel.cambiarActivo(nombreId, 1);
      req.session.flash = { exito: `Producto "${producto ? producto.nombre : nombreId}" reactivado.` };
      return res.redirect(destinoProducto(producto));
    } catch (error) {
      return next(error);
    }
  },

  /** Endpoint JSON para el buscador del carrito de ventas. */
  async buscarApi(req, res, next) {
    try {
      const termino = (req.query.q || '').trim();
      if (termino.length < 1) return res.json({ ok: true, productos: [] });
      const productos = await ProductoModel.buscarParaVenta(termino);
      return res.json({ ok: true, productos });
    } catch (error) {
      return next(error);
    }
  }
};
