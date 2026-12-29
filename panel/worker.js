// Panel de precios de Recambios Costa Rica. Base de datos D1 en env.DB; contraseña en el secreto env.CLAVE.
import PANEL from "./panel.html";
const RAW = "https://raw.githubusercontent.com/florinristache16-arch/index.html/claude/beautiful-faraday-nk5lsb/";
const REF = /^CR-[A-Z0-9-]{1,30}$/, enc = new TextEncoder();
const js = (o, s = 200, h = {}) => new Response(JSON.stringify(o), {status:s, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...h}});
const firma = async (env, t) => {
  const k = await crypto.subtle.importKey("raw", enc.encode(env.CLAVE), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(t)))].map(b => b.toString(16).padStart(2,"0")).join("");
};
const igual = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; };
const dentro = async (rq, env) => {
  const m = /(?:^|;\s*)s=(\d+)\.([0-9a-f]{64})/.exec(rq.headers.get("cookie") || "");
  return !!m && +m[1] > Date.now() && igual(m[2], await firma(env, "sesion" + m[1]));
};
const entero = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
function limpia(x){                     // deja pasar solo los campos conocidos y con valores válidos
  if (!x || typeof x.ref !== "string" || !REF.test(x.ref)) throw "Referencia no válida";
  if (x.d === null) return {ref:x.ref, d:null};
  const s = x.d, o = {};
  if (typeof s !== "object") throw "Datos no válidos";
  if (s.pre !== undefined) { if (!entero(s.pre, 1, 1e7)) throw `Precio no válido en ${x.ref}`; o.pre = s.pre; }
  if (s.n !== undefined) { if (typeof s.n !== "string" || !s.n.trim() || s.n.length > 160) throw `Nombre no válido en ${x.ref}`; o.n = s.n.trim(); }
  if (s.d !== undefined) { if (typeof s.d !== "string" || s.d.length > 1500) throw "La descripción es demasiado larga"; o.d = s.d.trim(); }
  if (s.e) { if (!["vendido","oculto"].includes(s.e)) throw "Estado no válido"; o.e = s.e; }
  if (s.foto !== undefined) { if (!entero(s.foto, 1, 1e14)) throw "Foto no válida"; o.foto = s.foto; }
  if (s.nuevo) {
    if (!o.n || !o.pre || !entero(s.c, 0, 99) || !Array.isArray(s.m) || s.m.length > 5 || !s.m.every(i => entero(i, 0, 199)) || !entero(s.f, -1, 9) || !entero(s.y, 0, 2100)) throw "Faltan datos del producto nuevo";
    Object.assign(o, {nuevo:1, c:s.c, m:s.m, f:s.f, y:s.y});
  }
  return {ref:x.ref, d:Object.keys(o).length ? o : null};
}
// Aplica [{ref,d}] de una vez: d=null devuelve el producto a su estado original
const aplica = (env, l) => { const t = JSON.stringify(l); return [
  env.DB.prepare("DELETE FROM cambios WHERE ref IN (SELECT json_extract(value,'$.ref') FROM json_each(?1))").bind(t),
  env.DB.prepare("INSERT INTO cambios(ref,d) SELECT json_extract(value,'$.ref'), json_extract(value,'$.d') FROM json_each(?1) WHERE json_type(value,'$.d')='object'").bind(t)]; };

export default { async fetch(rq, env){
  const u = new URL(rq.url), p = u.pathname, G = rq.method === "GET" || rq.method === "HEAD";
  try {
    if (G && p === "/") return new Response(PANEL, {headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-cache","x-frame-options":"DENY","x-robots-tag":"noindex","referrer-policy":"same-origin",
      "content-security-policy":"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' blob: data: https://raw.githubusercontent.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
    if (G && p === "/manifest.json") return js({name:"Precios Recambios Costa Rica",short_name:"Precios CR",start_url:"/",display:"standalone",background_color:"#063d25",theme_color:"#063d25",icons:[{src:"/icono.png",sizes:"512x512",type:"image/png"}]});
    if (G && (p === "/icono.png" || p === "/catalogo.js")) {
      const r = await fetch(RAW + (p === "/icono.png" ? "logo/perfil-whatsapp.png" : "catalogo.js"), {cf:{cacheTtl:300}});
      return new Response(r.body, {status:r.status, headers:{"content-type": p === "/icono.png" ? "image/png" : "text/javascript; charset=utf-8", "cache-control":"max-age=300"}});
    }
    if (G && p === "/cambios.json") {
      const r = await env.DB.prepare("SELECT json_group_object(ref, json(d)) j FROM cambios").first();
      return new Response(r?.j || "{}", {headers:{"content-type":"application/json; charset=utf-8","access-control-allow-origin":"*","cache-control":"max-age=20"}});
    }
    if (G && p.startsWith("/foto/")) {
      const r = await env.DB.prepare("SELECT b64, tipo FROM fotos WHERE ref=?1").bind(decodeURIComponent(p.slice(6))).first();
      if (!r) return new Response("No hay foto", {status:404});
      return new Response(Uint8Array.from(atob(r.b64), c => c.charCodeAt(0)), {headers:{"content-type":r.tipo,"cache-control":"public, max-age=31536000, immutable","x-content-type-options":"nosniff"}});
    }
    if (!p.startsWith("/api/")) return new Response("No existe", {status:404});
    if (p === "/api/yo") return js({ok:await dentro(rq, env)});
    if (rq.method !== "POST" || rq.headers.get("origin") !== u.origin) return js({error:"No permitido"}, 403);
    if (p === "/api/entrar") {
      const ip = rq.headers.get("cf-connecting-ip") || "-", t = Date.now();
      const n = await env.DB.prepare("SELECT count(*) n FROM intentos WHERE ip=?1 AND t>?2").bind(ip, t - 9e5).first("n");
      if (n >= 10) return js({error:"Demasiados intentos. Espera 15 minutos."}, 429);
      const {clave} = await rq.json();
      if (!env.CLAVE || typeof clave !== "string" || !igual(await firma(env, clave.trim()), await firma(env, env.CLAVE))) {
        await env.DB.batch([env.DB.prepare("DELETE FROM intentos WHERE t<?1").bind(t - 9e5), env.DB.prepare("INSERT INTO intentos(ip,t) VALUES(?1,?2)").bind(ip, t)]);
        return js({error:"La contraseña no es correcta."}, 401);
      }
      const x = t + 2592e6;
      return js({ok:true}, 200, {"set-cookie":`s=${x}.${await firma(env, "sesion" + x)}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict`});
    }
    if (!await dentro(rq, env)) return js({error:"Vuelve a entrar con la contraseña."}, 401);
    if (p === "/api/salir") return js({ok:true}, 200, {"set-cookie":"s=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict"});
    if (p === "/api/guardar") {
      const b = await rq.json();
      if (!Array.isArray(b.cambios) || !b.cambios.length || b.cambios.length > 5000) throw "Nada que guardar";
      const l = [...new Map(b.cambios.map(limpia).map(x => [x.ref, x])).values()], t = JSON.stringify(l.map(x => x.ref));
      const antes = await env.DB.prepare("SELECT json_group_array(json_object('ref', j.value, 'd', json(c.d))) a FROM json_each(?1) j LEFT JOIN cambios c ON c.ref=j.value").bind(t).first("a");
      await env.DB.batch([...aplica(env, l), env.DB.prepare("INSERT INTO historial(t,nota,antes) VALUES(?1,?2,?3)").bind(Date.now(), String(b.nota || "").slice(0, 200), antes),
        env.DB.prepare("DELETE FROM historial WHERE id <= (SELECT max(id) FROM historial) - 100")]);
      return js({ok:true, n:l.length});
    }
    if (p === "/api/ultimo") return js(await env.DB.prepare("SELECT id,t,nota FROM historial ORDER BY id DESC LIMIT 1").first() || {});
    if (p === "/api/deshacer") {
      const {id} = await rq.json(), h = await env.DB.prepare("SELECT id,antes FROM historial ORDER BY id DESC LIMIT 1").first();
      if (!h || h.id !== id) throw "No hay nada que deshacer";
      await env.DB.batch([...aplica(env, JSON.parse(h.antes)), env.DB.prepare("DELETE FROM historial WHERE id=?1").bind(id)]);
      return js({ok:true});
    }
    if (p.startsWith("/api/foto/")) {
      const ref = decodeURIComponent(p.slice(10)), a = new Uint8Array(await rq.arrayBuffer());
      const tipo = a[0] === 0xff && a[1] === 0xd8 ? "image/jpeg" : a[0] === 0x52 && a[8] === 0x57 && a[9] === 0x45 ? "image/webp" : "";
      if (!REF.test(ref) || !tipo || a.length > 6e5) throw "La foto no vale. Prueba con otra.";
      let s = ""; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192));
      await env.DB.prepare("INSERT OR REPLACE INTO fotos(ref,b64,tipo) VALUES(?1,?2,?3)").bind(ref, btoa(s), tipo).run();
      return js({ok:true, v:Date.now()});
    }
    return js({error:"No existe"}, 404);
  } catch (e) {
    if (typeof e === "string") return js({error:e}, 400);
    console.error(e); return js({error:"No se ha podido guardar. Prueba otra vez."}, 500);
  }
}};
