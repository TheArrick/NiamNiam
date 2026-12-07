// GitHub Pages no conoce las rutas de React Router (/negocio/..., /pedidos/...).
// Si alguien recarga o abre un enlace directo, Pages sirve 404.html: lo hacemos
// igual a index.html para que la app cargue y el router muestre la pantalla.
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
fs.copyFileSync(path.join(dist, 'index.html'), path.join(dist, '404.html'));
console.log('✓ dist/404.html creado (respaldo para rutas de la SPA)');
