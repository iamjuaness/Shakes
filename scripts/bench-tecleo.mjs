// Mide la app con un libro largo (REN-06, REN-08), en la compilación de producción y en Edge sin ventana.
// Uso: node scripts/bench-tecleo.mjs [palabras…] (100000, 300000 y 500000 si no se indica). El libro es sintético: no necesita el corpus.
// «cuadro»: from the key to the next frame on the screen, which is what the writer feels. «hilo»: how long the main thread is busy for each letter, with
// the work that the app leaves for later. «bloqueo»: the longest time that the window did not answer; the browser reports it from 50 ms. «memoria»: the JavaScript of the page, without its Workers.
import { abrirShakes } from "./edge.mjs";
import { TAMANOS, libroLargo } from "./generar-estres.mjs";

const LETRAS = 40, pausa = (ms) => new Promise((r) => setTimeout(r, ms));
// The goals of REN-08, for 500 000 words.
const METAS = { "cuadro, mediana": 33, "cuadro, p95": 50, "buscar, bloqueo": 100, "estadísticas, bloqueo": 50, "revisión, bloqueo": 50, "revisión otra vez, bloqueo": 50 };

async function medir(palabras) {
  const libro = libroLargo(palabras), CAPS = libro.book.children.length, app = await abrirShakes(), filas = {};
  try {
    const t0 = Date.now();
    await app.abrir(libro);
    await app.hasta(`document.querySelector(".ProseMirror")?.innerText.length > 1000`, "el editor", 30_000);
    filas["abrir (con la migración)"] = Date.now() - t0;
    await app.evaluar(`document.querySelector(".ProseMirror").focus()`);
    await pausa(4000); // el corrector termina de cargar
    const metrica = async (n) => (await app.cdp("Performance.getMetrics")).metrics.find((m) => m.name === n).value;
    const memoria = async () => { await app.cdp("HeapProfiler.collectGarbage"); return Math.round((await metrica("JSHeapUsedSize")) / 1e6); };
    const ocupado = async () => (await metrica("TaskDuration")) * 1000;
    filas["memoria al abrir (MB)"] = await memoria();
    // After the frame: a message goes behind the paint.
    await app.evaluar(`window.__c = []; window.__l = 0;
      addEventListener("keydown", (e) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => window.__c.push(performance.now() - e.timeStamp); c.port2.postMessage(0); }), true);
      new PerformanceObserver((l) => { for (const x of l.getEntries()) window.__l = Math.max(window.__l, x.duration); }).observe({ entryTypes: ["longtask"] });`);
    const hilo = [];
    for (let i = 0; i < LETRAS; i++) {
      const antes = await ocupado();
      await app.tecla("abcde "[i % 6]);
      await pausa(250); // una letra cada 250 ms; incluye el trabajo que la app deja para después
      hilo.push((await ocupado()) - antes);
    }
    const q = (ms, x) => { const o = [...ms].sort((a, b) => a - b); return Math.round(o[Math.min(o.length - 1, Math.floor(o.length * x))]); };
    for (const [n, ms] of [["cuadro", await app.evaluar("window.__c")], ["hilo", hilo]]) for (const [k, x] of [["mediana", 0.5], ["p95", 0.95], ["máximo", 1]]) filas[`${n}, ${k}`] = q(ms, x);
    // Each action: how long until its result, and the longest block in that time.
    const boton = (n) => app.evaluar(`[...document.querySelectorAll(".topbar button, .subtabs button, .cabecera button, nav button")].find((b) => b.textContent.trim() === ${JSON.stringify(n)}).click()`);
    const accion = async (nombre, hacer, listo) => {
      await pausa(1500); await app.evaluar("window.__l = 0");
      const t = Date.now();
      await hacer();
      while (!(await app.evaluar(`!!(${listo})`))) { if (Date.now() - t > 60_000) throw new Error(`No terminó: ${nombre}`); await pausa(20); }
      filas[`${nombre}, total`] = Date.now() - t;
      await pausa(800);
      filas[`${nombre}, bloqueo`] = Math.round(await app.evaluar("window.__l"));
    };
    const escribirEn = (v) => app.evaluar(`(() => { const x = document.querySelector(".findpane input"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(x, ${JSON.stringify(v)}); x.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await app.tecla("f", 2);
    await app.hasta(`document.querySelector(".findpane input")`, "el panel de buscar");
    await accion("buscar", () => escribirEn("puerta"), `/\\d/.test(document.querySelector(".findpane .cuenta")?.innerText ?? "")`);
    await escribirEn("");
    await accion("estadísticas", () => boton("Editar"), `document.querySelector(".stats")`);
    const informe = `!document.querySelector(".work") && document.querySelectorAll(".editorial tbody tr").length >= ${CAPS}`;
    await accion("revisión", () => boton("Revisión editorial"), informe);
    await boton("Escribir");
    await app.hasta(`document.activeElement?.matches(".ProseMirror")`, "el editor");
    await app.tecla("a");
    await accion("revisión otra vez", () => boton("Editar"), informe); // the mode opens its last page
    filas["memoria al final (MB)"] = await memoria();
    console.log(`\n${CAPS * 3000} palabras, ${CAPS} capítulos, ${libro.cards.length} fichas, ${LETRAS} letras (ms):`);
    for (const [k, v] of Object.entries(filas)) console.log(`  ${k.padEnd(30)}${String(/bloqueo/.test(k) && !v ? "< 50" : v).padStart(7)}${METAS[k] ? `   meta ${METAS[k]}${v > METAS[k] ? "  NO" : ""}` : ""}`);
    if (app.errores.length) { console.error(app.errores.join("\n")); process.exitCode = 1; }
  } finally { await app.cerrar(); }
}
const pedidos = process.argv.slice(2).map(Number);
for (const n of pedidos.length ? pedidos : TAMANOS) await medir(n);
