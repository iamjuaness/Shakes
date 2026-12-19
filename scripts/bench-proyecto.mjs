// Benchmark S0-08: coste de guardar y abrir un proyecto grande en el formato 1.x. Uso: node scripts/bench-proyecto.mjs
import { toMarkdown } from "../src/tree.ts";

const palabras = "el la de que y en un se no por con su para como más pero sus le ya o este sí porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante ellos e esto mí antes algunos qué unos yo otro otras otra él tanto esa estos mucho quienes nada muchos cual poco ella estar estas algunas algo nosotros".split(" ");
const parrafo = (n) => `<p>${Array.from({ length: n }, (_, i) => palabras[(i * 7 + n) % palabras.length]).join(" ")}.</p>`;
const capitulo = (i, palabrasTotales) => ({ id: `c${i}`, kind: "chapter", title: `Capítulo ${i}`, content: Array.from({ length: Math.ceil(palabrasTotales / 80) }, (_, j) => parrafo(60 + ((i + j) % 40))).join(""), children: [] });
const proyecto = (cap, pal, versiones) => {
  const book = { id: "b", kind: "book", title: "Novela", children: Array.from({ length: cap }, (_, i) => capitulo(i, pal / cap)) };
  const cards = Array.from({ length: 500 }, (_, i) => ({ id: `k${i}`, type: "character", name: `Personaje ${i}`, notes: "x".repeat(300), links: [{ to: `k${(i + 1) % 500}`, label: "amigo" }] }));
  const p = { book, cards, goal: 0, versions: [], log: {}, dailyGoal: 0 };
  p.versions = Array.from({ length: versiones }, (_, i) => ({ id: `v${i}`, at: new Date(2026, 0, 1 + i).toISOString(), label: "auto", auto: true, book: structuredClone(book), cards: structuredClone(cards) }));
  return p;
};
const ms = (f, n = 5) => { const t = []; let r; for (let i = 0; i < n; i++) { const a = performance.now(); r = f(); t.push(performance.now() - a); } t.sort((a, b) => a - b); return { mediana: +t[Math.floor(n / 2)].toFixed(1), r }; };
const mb = (b) => +(b / 1048576).toFixed(2);

const filas = [];
for (const [nombre, cap, pal, ver] of [["pequeño (20k, 0 ver.)", 20, 20_000, 0], ["novela (100k, 0 ver.)", 40, 100_000, 0], ["novela (100k, 20 ver.)", 40, 100_000, 20], ["novela (100k, 100 ver.)", 40, 100_000, 100], ["saga (10×100k, 0 ver.)", 400, 1_000_000, 0]]) {
  const p = proyecto(cap, pal, ver);
  const s = ms(() => JSON.stringify(p));
  const texto = s.r;
  const l = ms(() => JSON.parse(texto));
  const m = ms(() => toMarkdown(p.book), 3);
  filas.push({ caso: nombre, "tamaño MB": mb(Buffer.byteLength(texto)), "stringify ms": s.mediana, "parse ms": l.mediana, "toMarkdown ms": m.mediana });
}
console.table(filas);
console.log(`Node ${process.version}, ${process.platform}. Mediana de 5 ejecuciones (3 en toMarkdown). Cada guardado reescribe el archivo entero.`);
