/**
 * models/ProveedorModel.js
 * Acceso a datos de la tabla `proveedores` (la clave primaria es el NIT).
 */
const { pool } = require('../config/db');

const ProveedorModel = {
  /** Lista proveedores con filtros opcionales de búsqueda y estado. */
  async listar({ busqueda = '', activo = '' } = {}) {
    const condiciones = [];
    const params = [];

    if (busqueda) {
      condiciones.push('(nit LIKE ? OR razon_social LIKE ? OR contacto LIKE ?)');
      const like = `%${busqueda}%`;
      params.push(like, like, like);
    }
    if (activo === '1' || activo === '0') {
      condiciones.push('activo = ?');
      params.push(Number(activo));
    }

    const where = condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : '';
    const [filas] = await pool.execute(
      `SELECT * FROM proveedores ${where} ORDER BY razon_social ASC`,
      params
    );
    return filas;
  },

  /** Lista solo los proveedores activos (para selects). */
  async listarActivos() {
    const [filas] = await pool.execute(
      'SELECT nit, razon_social FROM proveedores WHERE activo = 1 ORDER BY razon_social ASC'
    );
    return filas;
  },

  /** Obtiene un proveedor por su NIT. */
  async obtener(nit) {
    const [filas] = await pool.execute(
      'SELECT * FROM proveedores WHERE nit = ? LIMIT 1',
      [nit]
    );
    return filas[0] || null;
  },

  /** Crea un proveedor. */
  async crear(datos) {
    await pool.execute(
      `INSERT INTO proveedores (nit, razon_social, contacto, telefono, email, direccion, activo)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        datos.nit,
        datos.razon_social,
        datos.contacto || null,
        datos.telefono || null,
        datos.email || null,
        datos.direccion || null
      ]
    );
  },

  /** Actualiza un proveedor. El NIT no se modifica (es la PK). */
  async actualizar(nit, datos) {
    await pool.execute(
      `UPDATE proveedores
         SET razon_social = ?, contacto = ?, telefono = ?, email = ?, direccion = ?
       WHERE nit = ?`,
      [
        datos.razon_social,
        datos.contacto || null,
        datos.telefono || null,
        datos.email || null,
        datos.direccion || null,
        nit
      ]
    );
  },

  /** Eliminación lógica: activo = 0. */
  async cambiarActivo(nit, activo) {
    await pool.execute('UPDATE proveedores SET activo = ? WHERE nit = ?', [activo ? 1 : 0, nit]);
  }
};

module.exports = ProveedorModel;
