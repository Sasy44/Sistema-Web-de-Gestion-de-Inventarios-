/**
 * config/db.js
 * Conexión centralizada a la base de datos MySQL usando el paquete mysql2
 * (con promesas) mediante un pool de conexiones reutilizables.
 */
require('dotenv').config();
const mysql = require('mysql2/promise');

// Se crea un pool para reutilizar conexiones y mejorar el rendimiento.
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'libreria_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  // Los DECIMAL se devuelven como Number y las fechas como cadenas,
  // lo que simplifica el formateo y evita problemas de zona horaria.
  decimalNumbers: true,
  dateStrings: true
});

/**
 * Verifica que la conexión a la base de datos funcione.
 * Se usa al arrancar el servidor para fallar rápido ante un error de config.
 */
async function probarConexion() {
  const conexion = await pool.getConnection();
  try {
    await conexion.query('SELECT 1');
    console.log('✔ Conexión a MySQL establecida correctamente.');
  } finally {
    conexion.release();
  }
}

module.exports = { pool, probarConexion };
