/**
 * models/ClienteModel.js
 * Acceso a datos de la tabla `clientes`.
 */
const { pool } = require('../config/db');

const ClienteModel = {
  /** Busca un cliente por CI/NIT. */
  async buscarPorCiNit(ciNit) {
    const [filas] = await pool.execute(
      'SELECT * FROM clientes WHERE ci_nit = ? LIMIT 1',
      [ciNit]
    );
    return filas[0] || null;
  },

  /** Obtiene un cliente por su id. */
  async obtenerPorId(id) {
    const [filas] = await pool.execute(
      'SELECT * FROM clientes WHERE id = ? LIMIT 1',
      [id]
    );
    return filas[0] || null;
  },

  /** Crea un cliente y devuelve su id. */
  async crear(datos) {
    const [res] = await pool.execute(
      `INSERT INTO clientes (ci_nit, nombres, apellidos, telefono, activo)
       VALUES (?, ?, ?, ?, 1)`,
      [
        datos.ci_nit,
        datos.nombres,
        datos.apellidos || '',
        datos.telefono || null
      ]
    );
    return res.insertId;
  },

  /**
   * Devuelve el cliente existente con ese CI/NIT o lo crea si no existe.
   * Se usa al registrar una venta.
   */
  async obtenerOCrear(datos) {
    const existente = await this.buscarPorCiNit(datos.ci_nit);
    if (existente) return existente.id;
    return this.crear(datos);
  }
};

module.exports = ClienteModel;
