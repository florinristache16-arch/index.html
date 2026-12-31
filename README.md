# Recambios Costa Rica

- `index.html`: pedir recambios por WhatsApp, eligiendo la pieza sobre el coche.
- `legal.html` y `garantia.html`: aviso legal, condiciones, privacidad y certificado de garantía.
- `catalogo.js` y `fotos/`: productos y sus fotos.
- `panel/`: aplicación con contraseña para cambiar precios, fotos y estado (Cloudflare Worker con base de datos D1; la web lee sus cambios si `CONFIG.panel` tiene la dirección).
- `logo/`: logo para fondo claro y oscuro, e imagen de perfil para WhatsApp.

Los datos del negocio están en el bloque `CONFIG` al principio de `index.html`.

## Web en Cloudflare

`web/worker.js` sirve la página pública (Worker `web`, base de datos D1 `web`, tabla en `web/tablas.sql`). Copia los archivos de este repositorio en la versión indicada por la variable `VERSION` (identificador completo del commit) y los guarda. Para actualizar la web: subir los cambios y poner en `VERSION` el commit nuevo. Tarea programada: cada minuto (`* * * * *`), copia las fotos pendientes.
