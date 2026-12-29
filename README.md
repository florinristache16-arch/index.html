# Recambios Costa Rica

- `index.html`: pedir recambios por WhatsApp, eligiendo la pieza sobre el coche.
- `legal.html` y `garantia.html`: aviso legal, condiciones, privacidad y certificado de garantía.
- `catalogo.js` y `fotos/`: productos y sus fotos.
- `panel/`: aplicación con contraseña para cambiar precios, fotos y estado (Cloudflare Worker con base de datos D1; la web lee sus cambios si `CONFIG.panel` tiene la dirección).
- `logo/`: logo para fondo claro y oscuro, e imagen de perfil para WhatsApp.

Los datos del negocio están en el bloque `CONFIG` al principio de `index.html`.
