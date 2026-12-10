/**
 * app.js
 * Punto de entrada de la aplicación Librería Rose.
 * Configura Express, EJS, sesiones, middlewares y rutas.
 */
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const { probarConexion } = require('./config/db');
const locals = require('./middlewares/locals');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const rutas = require('./routes');

const app = express();

// ---------------------------------------------------------------------
// Configuración del motor de vistas (EJS - renderizado en servidor)
// ---------------------------------------------------------------------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ---------------------------------------------------------------------
// Middlewares base
// ---------------------------------------------------------------------
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------
// Sesiones (cookie httpOnly)
// ---------------------------------------------------------------------
app.use(session({
  secret: process.env.SESSION_SECRET || 'libreria_rose_secreto',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 8 // 8 horas
  }
}));

// Variables y utilidades disponibles en todas las vistas.
app.use(locals);

// ---------------------------------------------------------------------
// Rutas de la aplicación
// ---------------------------------------------------------------------
app.use('/', rutas);

// ---------------------------------------------------------------------
// Manejo de errores (debe ir al final)
// ---------------------------------------------------------------------
app.use(notFound);
app.use(errorHandler);

// ---------------------------------------------------------------------
// Arranque del servidor
// ---------------------------------------------------------------------
const PORT = Number(process.env.PORT) || 3000;

(async () => {
  try {
    await probarConexion();
  } catch (error) {
    console.error('⚠ No se pudo conectar a la base de datos:', error.message);
    console.error('  Revisa tu archivo .env y que MySQL esté en ejecución.');
  }

  app.listen(PORT, () => {
    console.log(`✔ Librería Rose disponible en http://localhost:${PORT}`);
  });
})();

module.exports = app;
