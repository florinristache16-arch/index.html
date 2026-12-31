// Web pública de Recambios Costa Rica en Cloudflare.
// Los archivos salen de este repositorio (versión VERSION) y se guardan en la base de datos "web",
// así la página no depende de GitHub una vez copiados. Para actualizarla se cambia VERSION.
const ORIGEN = "https://raw.githubusercontent.com/florinristache16-arch/index.html/";
const TIPOS = { html:"text/html; charset=utf-8", js:"text/javascript; charset=utf-8", webp:"image/webp", png:"image/png", svg:"image/svg+xml" };
const VALE = /^(index\.html|legal\.html|garantia\.html|catalogo\.js|logo\/[a-z-]+\.(svg|png)|fotos\/\d+\.webp)$/;
const ext = f => f.split(".").pop();
const texto = f => /^(html|js|svg)$/.test(ext(f));
const a64 = b => { if (b.toBase64) return b.toBase64(); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i+8192)); return btoa(s); };
const de64 = t => Uint8Array.fromBase64 ? Uint8Array.fromBase64(t) : Uint8Array.from(atob(t), c => c.charCodeAt(0));

async function traer(f, env) {
  const r = await fetch(ORIGEN + env.VERSION + "/" + f);
  if (!r.ok) { await r.body?.cancel(); return { estado: r.status }; }
  const x = texto(f) ? await r.text() : a64(new Uint8Array(await r.arrayBuffer()));
  return { x, guardar: env.DB.prepare("INSERT INTO web(f,v,x) VALUES(?1,?2,?3) ON CONFLICT(f) DO UPDATE SET v=?2, x=?3").bind(f, env.VERSION, x) };
}

export default {
  async fetch(req, env, ctx) {
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("No permitido", { status: 405, headers: { allow: "GET, HEAD" } });
    let f = new URL(req.url).pathname.slice(1) || "index.html";
    if (!VALE.test(f)) return new Response("Página no encontrada", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    const fila = await env.DB.prepare("SELECT v,x FROM web WHERE f=?1").bind(f).first();
    let x = fila?.x || null, v = fila?.v;
    if (!x || v !== env.VERSION) {
      const n = await traer(f, env).catch(() => ({ estado: 502 }));
      if (n.x != null) { x = n.x; v = env.VERSION; ctx.waitUntil(n.guardar.run()); }
      else if (!x) return new Response("No disponible", { status: n.estado === 404 ? 404 : 503, headers: { "cache-control": "no-store" } });
    }
    const etag = `"${v.slice(0, 12)}"`;
    const h = { "content-type": TIPOS[ext(f)], "cache-control": texto(f) ? "public, max-age=60" : "public, max-age=86400", etag,
      "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "x-frame-options": "SAMEORIGIN" };
    if ((req.headers.get("if-none-match") || "").includes(etag)) return new Response(null, { status: 304, headers: h });
    return new Response(req.method === "HEAD" ? null : texto(f) ? x : de64(x), { headers: h });
  },
  // cada minuto copia las fotos que falten, de 15 en 15
  async scheduled(_, env) {
    const { results } = await env.DB.prepare("SELECT f FROM web WHERE v<>?1 LIMIT 15").bind(env.VERSION).all();
    const l = (await Promise.all(results.map(r => traer(r.f, env).catch(() => ({}))))).filter(n => n.guardar);
    if (l.length) await env.DB.batch(l.map(n => n.guardar));
  }
};
