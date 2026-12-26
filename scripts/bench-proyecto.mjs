// Mide lo que cuesta guardar, leer, buscar y exportar un libro largo (S0-08, REN-08), sin la ventana. La ventana se mide con bench-tecleo.mjs.
// Uso: node scripts/bench-proyecto.mjs
import { leerProyecto, serializar } from "../src/core/format/archivo.ts";
import { toMarkdown } from "../src/markdown.ts";
import { coincidencias, newProject, snapshot } from "../src/tree.ts";
import { TAMANOS, libroLargo } from "./generar-estres.mjs";

const ms = async (f, n = 5) => { const t = []; let r; for (let i = 0; i < n; i++) { const a = performance.now(); r = await f(); t.push(performance.now() - a); } t.sort((a, b) => a - b); return { mediana: +t[Math.floor(n / 2)].toFixed(1), r }; };
const filas = [];
for (const palabras of TAMANOS) for (const versiones of [0, 20]) {
  let p = { ...newProject("book", "Libro largo"), ...libroLargo(palabras) };
  for (let i = 0; i < versiones; i++) p = snapshot({ ...p, book: { ...p.book, children: p.book.children.map((c, k) => (k === i ? { ...c, content: c.content + "<p>Otra línea.</p>" } : c)) } }, `v${i}`);
  const s = await ms(() => serializar(p, 1)), l = await ms(() => leerProyecto(s.r)), f = {
    palabras, versiones, "tamaño MB": +(Buffer.byteLength(s.r) / 1048576).toFixed(2), "guardar ms": s.mediana, "leer ms": l.mediana };
  if (!versiones) Object.assign(f, {
    "buscar ms": (await ms(() => coincidencias(p.book, "puerta", {}, Infinity))).mediana, // a word that is in all the chapters, with no maximum
    "buscar sin resultado ms": (await ms(() => coincidencias(p.book, "zarigüeya"))).mediana,
    "toMarkdown ms": (await ms(() => toMarkdown(p.book), 3)).mediana });
  filas.push(f);
}
console.table(filas);
console.log(`Node ${process.version}, ${process.platform}. Mediana de 5 ejecuciones (3 en toMarkdown).`);
