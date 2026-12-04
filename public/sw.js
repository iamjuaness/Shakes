// Shakes sin conexión (solo versión web). La página se pide primero a la red y, sin red, sale de la caché; el resto
// (JS, CSS, fuentes, diccionarios de jsDelivr) sale de la caché y se refresca por detrás. precache.json lo genera
// vite.config.ts: la lista de archivos de la versión publicada, para tener también lo que aún no se abrió (Maquetar…).
// shortcut: no borra archivos de versiones viejas de la caché; si crece demasiado, cambiar CACHE para empezar de cero.
const CACHE = "shakes-v1";
const CDN = "https://cdn.jsdelivr.net/";

async function precachear() {
  try {
    const lista = await (await fetch("precache.json", { cache: "no-store" })).json();
    const c = await caches.open(CACHE);
    const faltan = [];
    for (const f of lista) if (!(await c.match(f))) faltan.push(f);
    await c.addAll(faltan);
  } catch { /* sin red o sin lista (desarrollo): ya se rellenará */ }
}

self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.add("./")).then(precachear).catch(() => {})); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const url = new URL(r.url);
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then((res) => {
      const copia = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put("./", copia)).then(precachear));
      return res;
    }).catch(async () => (await caches.match("./")) ?? Response.error()));
    return;
  }
  if (url.origin !== location.origin && !r.url.startsWith(CDN)) return; // GitHub (actualizaciones, plugins): siempre a la red
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const guardada = await c.match(r);
    const red = fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; });
    if (guardada) { e.waitUntil(red.catch(() => {})); return guardada; }
    return red;
  }));
});
