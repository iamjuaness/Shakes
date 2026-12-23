// Mide el tiempo ocupado del hilo principal por letra en un libro largo (REN-06), en la compilación de producción.
// Uso: node scripts/bench-tecleo.mjs [palabras] (180000 si no se indica). Usa un libro sintético: no necesita el corpus.
import { abrirShakes } from "./edge.mjs";

const total = Number(process.argv[2] ?? 180_000), CAPS = Math.max(1, Math.round(total / 3000)), LETRAS = 40;
const vocabulario = "el la de que y en un se no por con su para como más pero sus este porque esta entre cuando muy sin sobre también hasta hay donde quien desde todo durante uno contra otros ese ellos antes algunos unos otro tanto esa estos mucho nada poco ella estar algo nosotros casa ventana noche camino Elena Mateo miró dijo abrió calle puerta silencio lluvia".split(" ");
let azar = 7;
const palabra = () => vocabulario[(azar = (azar * 48271) % 2147483647) % vocabulario.length];
const parrafo = (i) => `<p>${i % 3 ? "" : "—"}${Array.from({ length: 50 }, (_, k) => (k === 20 ? `<em>${palabra()}</em>` : palabra())).join(" ")}.</p>`;
const capitulo = (i) => ({ id: `c${i}`, kind: "chapter", title: `Capítulo ${i + 1}`, content: Array.from({ length: 60 }, (_, k) => parrafo(k)).join(""), children: [] });
const cards = ["Elena", "Mateo", ...Array.from({ length: 48 }, (_, i) => `Personaje ${i}`)].map((name, i) => ({ id: `f${i}`, type: "character", name, notes: "" }));

const app = await abrirShakes();
try {
  await app.abrir({ book: { id: "b", kind: "book", title: "Libro largo", children: Array.from({ length: CAPS }, (_, i) => capitulo(i)) }, cards, versions: [], log: {}, goal: 0, dailyGoal: 0, ext: {}, last: "c0" });
  await app.hasta(`document.querySelector(".ProseMirror")?.innerText.length > 1000`, "el editor");
  await app.evaluar(`document.querySelector(".ProseMirror").focus()`);
  await new Promise((r) => setTimeout(r, 4000)); // el corrector termina de cargar
  const ocupado = async () => (await app.cdp("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value * 1000;
  const ms = [];
  for (let i = 0; i < LETRAS; i++) {
    const antes = await ocupado();
    await app.tecla("abcde "[i % 6]);
    await new Promise((r) => setTimeout(r, 250)); // una letra cada 250 ms; incluye el trabajo que la app deja para después
    ms.push((await ocupado()) - antes);
  }
  ms.sort((a, b) => a - b);
  const q = (x) => ms[Math.min(ms.length - 1, Math.floor(ms.length * x))].toFixed(0);
  console.log(`${CAPS * 3000} palabras, ${CAPS} capítulos, ${cards.length} fichas, ${LETRAS} letras. Hilo principal ocupado por letra: mediana ${q(0.5)} ms, percentil 95 ${q(0.95)} ms, máximo ${q(1)} ms.`);
  if (app.errores.length) { console.error(app.errores.join("\n")); process.exitCode = 1; }
} finally { await app.cerrar(); }
