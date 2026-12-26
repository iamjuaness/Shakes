// Shakes without a connection (NUC-06), only in the web version. Each version of the app has its own cache, and a page always gets all its files
// from one version. A new version downloads next to the one in use. It waits until the user accepts it, or until no tab is open.
// vite.config.ts writes the three constants: the name of the cache, the files of the version, and the files that only some users need.
const CACHE = __CACHE__, LISTA = __LISTA__, OPCIONALES = __OPCIONALES__;
const INICIO = new URL("./", location).href;
const viejas = async () => (await caches.keys()).filter((k) => k.startsWith("shakes-") && k !== CACHE); // other apps can have a cache in the same address

async function instalar() {
  const c = await caches.open(CACHE), antes = await Promise.all((await viejas()).map((k) => caches.open(k)));
  const previo = async (f) => { for (const v of antes) { const r = await v.match(f); if (r) return r; } };
  // A name in assets/ changes with its content: if an earlier version has it, it is the same file.
  await Promise.all(LISTA.map(async (f) => { const r = f.startsWith("assets/") && (await previo(f)); return r ? c.put(f, r) : c.add(new Request(f, { cache: "reload" })); }));
  // What this user had (the lexicon of a language, a dictionary) stays without a connection too. Without one of these files the app opens.
  await Promise.allSettled(OPCIONALES.map(async (f) => { const r = await previo(f); if (r) await (f.startsWith("assets/") ? c.put(f, r) : c.add(new Request(f, { cache: "reload" }))); }));
}

self.addEventListener("install", (e) => e.waitUntil(instalar()));
self.addEventListener("activate", (e) => e.waitUntil(viejas().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", (e) => { if (e.data === "activar") self.skipWaiting(); });

self.addEventListener("fetch", (e) => {
  const r = e.request, url = r.url.split(/[?#]/)[0];
  if (r.method !== "GET" || !url.startsWith(INICIO)) return; // the updates, the dictionaries and the DOI always go to the network
  const f = url === INICIO + "index.html" ? "" : url.slice(INICIO.length);
  if (r.mode === "navigate" && f) return; // a file that opens alone is not the app
  e.respondWith((async () => {
    const c = await caches.open(CACHE), guardada = await c.match(f ? url : INICIO);
    if (guardada) return guardada;
    const res = await fetch(r);
    if (res.ok && OPCIONALES.includes(f)) e.waitUntil(c.put(url, res.clone()));
    return res;
  })());
});
