/**
 * models/UsuarioModel.js
 * Acceso a datos de la tabla `usuarios`. Todas las consultas usan
 * parámetros preparados (nunca se concatena SQL con datos del usuario).
 */
const { pool } = require('../config/db');

const UsuarioModel = {
  /** Busca un usuario por su nombre de usuario (para el login). */
  async buscarPorUsername(username) {
    const [filas] = await pool.execute(
      'SELECT * FROM usuarios WHERE username = ? LIMIT 1',
      [username]
    );
    return filas[0] || null;
  },

  /** Obtiene un usuario por su id. */
  async obtenerPorId(id) {
    const [filas] = await pool.execute(
      `SELECT id, rol, ci, nombres, apellidos, telefono, email, direccion,
              username, activo, fecha_ingreso
       FROM usuarios WHERE id = ? LIMIT 1`,
      [id]
    );
    return filas[0] || null;
  },

  /** Lista todos los usuarios (sin el hash de contraseña). */
  async listar() {
    const [filas] = await pool.execute(
      `SELECT id, rol, ci, nombres, apellidos, telefono, email, direccion,
              username, activo, fecha_ingreso
       FROM usuarios ORDER BY nombres ASC`
    );
    return filas;
  },

  /** Verifica si ya existe un username (opcionalmente excluyendo un id). */
  async existeUsername(username, excluirId = null) {
    const sql = excluirId
      ? 'SELECT id FROM usuarios WHERE username = ? AND id <> ? LIMIT 1'
      : 'SELECT id FROM usuarios WHERE username = ? LIMIT 1';
    const params = excluirId ? [username, excluirId] : [username];
    const [filas] = await pool.execute(sql, params);
    return filas.length > 0;
  },

  /** Verifica si ya existe un CI (opcionalmente excluyendo un id). */
  async existeCi(ci, excluirId = null) {
    const sql = excluirId
      ? 'SELECT id FROM usuarios WHERE ci = ? AND id <> ? LIMIT 1'
      : 'SELECT id FROM usuarios WHERE ci = ? LIMIT 1';
    const params = excluirId ? [ci, excluirId] : [ci];
    const [filas] = await pool.execute(sql, params);
    return filas.length > 0;
  },

  /** Crea un nuevo usuario. */
  async crear(datos) {
    const [res] = await pool.execute(
      `INSERT INTO usuarios
         (rol, ci, nombres, apellidos, telefono, email, direccion, username, password_hash, activo, fecha_ingreso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURDATE())`,
      [
        datos.rol,
        datos.ci,
        datos.nombres,
        datos.apellidos,
        datos.telefono || null,
        datos.email || null,
        datos.direccion || null,
        datos.username,
        datos.password_hash
      ]
    );
    return res.insertId;
  },

  /**
   * Actualiza los datos de un usuario. Si `password_hash` viene definido,
   * también actualiza la contraseña.
   */
  async actualizar(id, datos) {
    const campos = [
      'rol = ?', 'ci = ?', 'nombres = ?', 'apellidos = ?',
      'telefono = ?', 'email = ?', 'direccion = ?', 'username = ?'
    ];
    const valores = [
      datos.rol, datos.ci, datos.nombres, datos.apellidos,
      datos.telefono || null, datos.email || null, datos.direccion || null, datos.username
    ];

    if (datos.password_hash) {
      campos.push('password_hash = ?');
      valores.push(datos.password_hash);
    }

    valores.push(id);
    await pool.execute(
      `UPDATE usuarios SET ${campos.join(', ')} WHERE id = ?`,
      valores
    );
  },

  /** Activa o desactiva un usuario (baja lógica). */
  async cambiarActivo(id, activo) {
    await pool.execute('UPDATE usuarios SET activo = ? WHERE id = ?', [activo ? 1 : 0, id]);
  },

  /** Cuenta cuántos usuarios activos existen (para proteger al último DUEÑO). */
  async contarDuenosActivos() {
    const [filas] = await pool.execute(
      "SELECT COUNT(*) AS total FROM usuarios WHERE rol = 'DUEÑO' AND activo = 1"
    );
    return filas[0].total;
  }
};

module.exports = UsuarioModel;
