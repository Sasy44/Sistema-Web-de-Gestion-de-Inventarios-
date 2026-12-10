/**
 * public/js/app.js
 * Interacciones generales de la interfaz: menú lateral en móvil,
 * cierre automático de mensajes y comportamiento del carrito de ventas.
 */
document.addEventListener('DOMContentLoaded', () => {
  // Menú lateral (móvil)
  const btnMenu = document.getElementById('btnMenu');
  if (btnMenu) {
    btnMenu.addEventListener('click', () => {
      document.body.classList.toggle('menu-abierto');
    });
  }

  // Ocultar mensajes flash automáticamente
  document.querySelectorAll('.alert').forEach((alerta) => {
    setTimeout(() => {
      alerta.style.transition = 'opacity .5s';
      alerta.style.opacity = '0';
      setTimeout(() => alerta.remove(), 500);
    }, 4000);
  });
});
