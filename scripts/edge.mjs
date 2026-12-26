// Compila Shakes y la abre en Edge sin ventana, por CDP. Lo usan e2e.mjs y bench-tecleo.mjs. Sin dependencias: Node ya trae WebSocket.
// En un equipo sin Edge en la ruta habitual, la variable EDGE indica el ejecutable (sirve cualquier Chromium).
// La variable DIST usa una compilación ya hecha en vez de compilar: sirve para medir dos versiones con el mismo script.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, preview } from "vite";

const RUTAS = [process.env.EDGE, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/usr/bin/microsoft-edge"];

const AJUSTES = { lang: "es", tour: true, sencillo: false, checkUpdates: false };

export async function abrirShakes() {
  const exe = RUTAS.find((r) => r && existsSync(r));
  if (!exe) throw new Error("No se encuentra Edge. Indica su ruta en la variable EDGE.");
  const tmp = mkdtempSync(join(tmpdir(), "shakes-e2e-")), outDir = process.env.DIST ?? join(tmp, "dist");
  let servidor, edge, principal;
  const cerrar = async () => {
    if (edge?.exitCode === null) {
      const fin = new Promise((r) => edge.once("exit", r));
      if (principal) principal.cdp("Browser.close").catch(() => edge.kill()); else edge.kill(); // no wait for the answer: Edge can close before it sends one
      await Promise.race([fin, new Promise((r) => setTimeout(r, 5000))]);
      edge.kill();
    }
    principal?.soltar();
    await servidor?.close();
    try { rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { console.warn(`No se pudo borrar ${tmp}`); }
  };
  // Una pestaña, por su dirección de depuración.
  const conectar = async (direccion) => {
    const ws = new WebSocket(direccion), espera = new Map(), errores = [], cargas = [];
    let n = 0;
    const cdp = (method, params = {}) => new Promise((ok, mal) => { const id = ++n; espera.set(id, { ok, mal }); ws.send(JSON.stringify({ id, method, params })); });
    await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = () => mal(new Error("No se pudo conectar con Edge")); });
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) { const e = espera.get(m.id); espera.delete(m.id); m.error ? e.mal(new Error(m.error.message)) : e.ok(m.result); }
      else if (m.method === "Runtime.exceptionThrown") errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      else if (m.method === "Page.loadEventFired") cargas.shift()?.();
    };
    for (const d of ["Page", "Runtime", "Performance"]) await cdp(d + ".enable");
    // Los diálogos del sistema no existen sin ventana: los archivos viven en el almacén privado del navegador (OPFS).
    // `localStorage["e2e.archivo"]` dice qué archivo «elige» el usuario.
    await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `{
      const elegido = async () => (await navigator.storage.getDirectory()).getFileHandle(localStorage.getItem("e2e.archivo"), { create: true });
      window.showOpenFilePicker = async () => [await elegido()];
      window.showSaveFilePicker = elegido;
      // What the security policy blocks goes to \`errores\`. Chromium sometimes reports \`connect-src data\` when an image with a \`data:\` address enters the
      // page, and the image is there: that one does not count. The app itself must not read a \`data:\` address.
      const pedir = window.fetch, fallo = (x) => setTimeout(() => { throw new Error("CSP: " + x); });
      window.fetch = function (u, o) { if (String(u?.url ?? u).startsWith("data:")) fallo("fetch data:"); return pedir.call(this, u, o); };
      document.addEventListener("securitypolicyviolation", (e) => { if (e.violatedDirective + e.blockedURI !== "connect-srcdata") fallo([e.violatedDirective, e.blockedURI, e.sourceFile, e.lineNumber].join(" ")); });
    }` });
    const evaluar = async (expression) => {
      const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const cargar = async (accion) => { const fin = new Promise((r) => cargas.push(r)); await accion(); await fin; };
    // Espera a que `expresion` dé un valor verdadero en la página.
    const hasta = async (expresion, que, ms = 8_000) => {
      for (const t = Date.now(); Date.now() - t < ms; await new Promise((r) => setTimeout(r, 50))) if (await evaluar(`!!(${expresion})`)) return;
      throw new Error(`No apareció: ${que}\n${await evaluar("document.body.innerText.slice(0, 500)")}`);
    };
    const tecla = async (key, modifiers = 0) => {
      const letra = key.length === 1 && !modifiers, k = { key, modifiers, code: /^[a-z]$/i.test(key) ? "Key" + key.toUpperCase() : key, windowsVirtualKeyCode: { Backspace: 8, Tab: 9, Enter: 13, Escape: 27, " ": 32 }[key] ?? (/^[^a-z\d]$/i.test(key) ? 0 : key.toUpperCase().charCodeAt(0)) }; // the code of «.» would be the one of Delete
      await cdp("Input.dispatchKeyEvent", { type: letra ? "keyDown" : "rawKeyDown", ...k, ...(letra ? { text: key } : {}) });
      await cdp("Input.dispatchKeyEvent", { type: "keyUp", ...k });
    };
    const kv = (modo, op) => `new Promise((ok, mal) => { const r = indexedDB.open("shakes", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onerror = () => mal(r.error); r.onsuccess = () => { const t = r.result.transaction("kv", "${modo}"), q = t.objectStore("kv").${op}; t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = () => mal(t.error); }; })`;
    const app = {
      url, cdp, evaluar, hasta, tecla, errores,
      soltar: () => ws.close(),
      // Una página del mismo origen sin la app: lo que se prepara aquí no lo pisa el autoguardado.
      fuera: () => cargar(() => cdp("Page.navigate", { url: url + "lexicos.txt" })),
      inicio: () => cargar(() => cdp("Page.navigate", { url })),
      // Empieza de cero con este proyecto, guardado como lo hacía la 2.1: así cada prueba pasa también por la migración.
      abrir: async (proyecto) => {
        await app.fuera();
        await app.evaluar(kv("readwrite", "clear()"));
        await app.evaluar("sessionStorage.clear(); localStorage.clear()");
        await app.guardar("settings", AJUSTES);
        await app.guardar("project", proyecto);
        await app.inicio();
      },
      recargar: () => cargar(() => cdp("Page.reload")),
      escribir: async (texto) => { for (const c of texto) await tecla(c); },
      // El botón cuyo texto, sin el icono de delante, es `texto`.
      pulsar: async (texto) => {
        const boton = `[...document.querySelectorAll("button")].find((b) => b.offsetParent && b.textContent.replace(/^[^\\p{L}«]+/u, "").trim() === ${JSON.stringify(texto)})`;
        await hasta(boton, `botón «${texto}»`);
        await evaluar(`${boton}.click()`);
      },
      leer: (clave) => evaluar(kv("readonly", `get(${JSON.stringify(clave)})`)),
      claves: () => evaluar(kv("readonly", "getAllKeys()")),
      guardar: (clave, valor) => evaluar(kv("readwrite", `put(${JSON.stringify(valor)}, ${JSON.stringify(clave)})`)),
      // Archivos del «disco». `elegir` decide cuál devuelve el próximo diálogo de abrir o de guardar.
      elegir: (nombre) => evaluar(`localStorage.setItem("e2e.archivo", ${JSON.stringify(nombre)})`),
      leerArchivo: (nombre) => evaluar(`navigator.storage.getDirectory().then((d) => d.getFileHandle(${JSON.stringify(nombre)})).then((h) => h.getFile()).then((f) => f.text())`),
      escribirArchivo: (nombre, texto) => evaluar(`(async () => { const w = await (await (await navigator.storage.getDirectory()).getFileHandle(${JSON.stringify(nombre)}, { create: true })).createWritable(); await w.write(${JSON.stringify(texto)}); await w.close(); })()`),
    };
    return app;
  };
  let url;
  try {
    if (!process.env.DIST) await build({ logLevel: "error", build: { outDir, emptyOutDir: true } });
    const cambios = new Map(); // address -> the new content: a file of the server that a test changes. «*»: the server does not answer
    const alterar = { name: "alterar", configurePreviewServer: (s) => void s.middlewares.use((req, res, next) => { if (cambios.has("*")) return void req.destroy(); const f = cambios.get(req.url.split("?")[0]); if (!f) return next(); res.setHeader("Content-Type", "text/javascript"); res.end(f(readFileSync(join(outDir, req.url.split("?")[0]), "utf8"))); }) };
    servidor = await preview({ plugins: [alterar], logLevel: "error", build: { outDir }, preview: { port: 4190, strictPort: false, host: "127.0.0.1" } });
    url = servidor.resolvedUrls.local[0];
    edge = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${join(tmp, "perfil")}`, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--window-size=1400,900", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
    const puerto = await new Promise((ok, mal) => {
      let s = "";
      edge.stderr.setEncoding("utf8").on("data", (d) => { const m = (s += d).match(/DevTools listening on ws:\/\/[^:]+:(\d+)/); if (m) ok(m[1]); });
      edge.once("exit", () => mal(new Error("Edge se cerró al arrancar:\n" + s)));
      setTimeout(() => mal(new Error("Edge no abrió el puerto de depuración en 30 s")), 30_000).unref();
    });
    const pagina = (await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json()).find((p) => p.type === "page");
    principal = await conectar(pagina.webSocketDebuggerUrl);
    await principal.inicio();
    // Sin recorrido y con la interfaz completa: así todas las pestañas están a la vista.
    await principal.guardar("settings", AJUSTES);
    // Otra pestaña del mismo navegador, con la app abierta. `cerrar` la cierra.
    const pestana = async () => {
      const p = await (await fetch(`http://127.0.0.1:${puerto}/json/new?about:blank`, { method: "PUT" })).json();
      const otra = await conectar(p.webSocketDebuggerUrl);
      await otra.inicio();
      return { ...otra, cerrar: async () => { await otra.cdp("Page.close"); otra.soltar(); } };
    };
    return { ...principal, pestana, cambios, cerrar };
  } catch (e) { await cerrar(); throw e; }
}
