# Remi

Juego de remi rumano para el navegador: *remi etalat* y *remi pe tablă*, contra
1 a 3 rivales del ordenador o en una mesa con amigos (de 2 a 4 jugadores).

- `index.html`: la página. Abierta directamente permite jugar contra el ordenador.
- `logic.js`: reglas y rivales, compartidos por la página y el servidor.
- `server/worker.js`: mesas con amigos, en Cloudflare Workers y Durable Objects.

Pruebas de las reglas: `node test/logic.test.mjs`
Servidor en local: `npx wrangler dev`. Publicar: `npx wrangler deploy`
