// Comprueba la app contra un corpus local de proyectos (carpeta corpus/, fuera de git). Uso: npm run corpus [filtro]
// El filtro es una expresión regular sobre el nombre del archivo: sirve para repartir el corpus entre varios procesos.
// corpus/proyectos: deben abrir sin perder texto y exportar a todos los formatos. corpus/danados: abrir sin fallar o dar un error claro.
// corpus/importar: Word, Markdown y texto. Puedes copiar ahí tus propios archivos: la prueba no los modifica.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { leerProyecto, serializar } from "../src/core/format/archivo.ts";
import { analyze, books, dialogueShare, mentions, plainText, scenes, toMarkdown, totalWords } from "../src/tree.ts";
import { printHtml, toDocxFiles, toEpubFiles, zip } from "../src/export.ts";
import { toFountain, toLatex } from "../src/formatos.ts";
import { validarDocx, validarEpub, validarPdf } from "../src/validar.ts";
import { controlPrevio } from "../src/publicacion.ts";
import { analizar } from "../src/reglas.ts";
import { leerHistoria } from "../src/relato.ts";
import { comparar, montar } from "../src/revision.ts";
import { ajustesDe } from "../src/maqueta/ajustes.ts";
import { componer } from "../src/maqueta/componer.ts";
import { maquetaPdf } from "../src/maqueta/pdf.ts";
import { leerFuente } from "../src/maqueta/fuentes.ts";
import { guionPdf } from "../plugins/herramientas/guion/pdf.ts";
import { estructura, leerDocumento } from "../src/importar.ts";

if (!existsSync("corpus")) { console.log("No hay carpeta corpus/: nada que comprobar."); process.exit(0); }
const { DOMParser } = new JSDOM("").window;
const archivo = (e, s) => new Uint8Array(readFileSync(`node_modules/@fontsource/eb-garamond/files/eb-garamond-${s}-${e}.woff`));
const fuente = (e) => leerFuente(...["latin", "latin-ext", "greek", "cyrillic"].map((s) => archivo(e, s)));
const familia = { r: fuente("400-normal"), i: fuente("400-italic"), b: fuente("700-normal"), bi: fuente("700-italic") };

const filtro = new RegExp(process.argv[2] ?? "");
const fallos = [], lentos = [];
let hechas = 0;
const prueba = async (donde, que, f) => {
  hechas++;
  const a = performance.now();
  try { const m = await f(); if (m) fallos.push(`${donde} · ${que}: ${m}`); } catch (e) { fallos.push(`${donde} · ${que}: lanza ${String(e?.stack ?? e).split("\n").slice(0, 2).join(" ")}`); }
  const ms = performance.now() - a;
  if (ms > 1500) lentos.push(`${donde} · ${que}: ${Math.round(ms)} ms`);
};
const lista = (d) => (existsSync(`corpus/${d}`) ? readdirSync(`corpus/${d}`).filter((n) => filtro.test(`${d}/${n}`)).map((n) => [n, readFileSync(`corpus/${d}/${n}`)]) : []);
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const palabras = (html) => (html.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uffff]|[\ud800-\udbff](?![\udc00-\udfff])/g, "").replace(/<\/?(strong|em|b|i|u|s|code|a)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENT[e]).normalize("NFC").match(/[\p{L}\p{N}]+/gu) ?? []).map((x) => x.toLowerCase());
const cuenta = (ws) => { const m = new Map(); for (const w of ws) m.set(w, (m.get(w) ?? 0) + 1); return m; };
// Palabras de `a` que faltan en `b` (con su número de apariciones).
const faltan = (a, b) => { const y = cuenta(b), out = []; for (const [w, n] of cuenta(a)) if ((y.get(w) ?? 0) < n) out.push(`${w}×${n - (y.get(w) ?? 0)}`); return out.length ? `faltan ${out.length} palabras: ${out.slice(0, 8).join(", ")}` : ""; };
const textos = (raw) => { const o = []; const w = (x) => { if (!x) return; if (typeof x.content === "string") o.push(x.content); (x.children ?? []).forEach(w); }; w(raw.book ?? raw); return o.join(" "); };
const xmlMal = (files) => Object.entries(files).filter(([k]) => /\.(xml|xhtml|opf|rels)$/.test(k)).flatMap(([k, v]) => {
  const e = new DOMParser().parseFromString(typeof v === "string" ? v : new TextDecoder().decode(v), "application/xml").querySelector("parsererror");
  return e ? [`${k}: ${e.textContent.replace(/\s+/g, " ").slice(0, 160)}`] : [];
}).slice(0, 3).join(" | ");

mkdirSync("corpus/salida", { recursive: true });
for (const [n, bytes] of lista("proyectos")) {
  const texto = bytes.toString("utf8"), raw = JSON.parse(texto);
  let p;
  await prueba(n, "abrir", async () => { const r = await leerProyecto(texto); if (!r.ok) return r.error.message; p = r.value.project; });
  if (!p) continue;
  const todo = textos(raw), hojas = scenes(p.book).map((s) => s.scene);
  await prueba(n, "conserva el texto", () => faltan(palabras(todo), palabras(hojas.map((h) => h.content ?? "").join(" "))));
  await prueba(n, "conserva fichas y versiones", async () => (p.cards.length !== (raw.cards ?? []).length ? "cambia el número de fichas" : (raw.versions ?? []).length > p.versions.length ? "pierde versiones" : ""));
  await prueba(n, "guardar y reabrir", async () => { const r = await leerProyecto(serializar(p, 5, true)); return !r.ok ? r.error.message : JSON.stringify(r.value.project.book) !== JSON.stringify(p.book) ? "el libro cambia" : JSON.stringify(r.value.project.ext) !== JSON.stringify(p.ext) ? "ext cambia" : ""; });
  await prueba(n, "análisis", () => { mentions(p.book, "Irene"); analizar(p.book, p.cards, leerHistoria(p.ext)); analyze(plainText(p.book)); dialogueShare(p.book); });
  await prueba(n, "comparar capítulos", () => { for (const h of hojas.slice(0, 5)) { const a = h.content ?? "", b = a.replace("Nadie", "Alguien"), z = comparar(a, b); if (montar(z, () => false) !== a || montar(z, () => true) !== b) return `«${h.title}» no se reconstruye igual`; } });
  const obras = books(p.book);
  for (const obra of [p.book, ...obras.filter((o) => o !== p.book)]) {
    const d = `${n}${obra === p.book ? "" : ` (${obra.title})`}`, lang = p.lang || "es", a = ajustesDe(p.ext?.maqueta?.[obra.id]), mias = palabras(scenes(obra).map((s) => s.scene.content ?? "").join(" ")), base = `corpus/salida/${n.replace(/\.shks$/, "")}${obra === p.book ? "" : "-" + (obras.indexOf(obra) + 1)}`;
    const guarda = async (ext, x) => writeFileSync(`${base}.${ext}`, x);
    await prueba(d, "control previo", () => void controlPrevio(obra, "epub"));
    await prueba(d, "Markdown", () => { const md = toMarkdown(obra); void guarda("md", md); return faltan(mias, palabras(md.replace(/[*_]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;"))); });
    await prueba(d, "HTML", () => { const h = printHtml(obra); void guarda("html", h); return faltan(mias, palabras(new DOMParser().parseFromString(h, "text/html").body.innerHTML)); });
    await prueba(d, "LaTeX y Fountain", async () => { await guarda("tex", toLatex(obra, lang)); await guarda("fountain", toFountain(obra)); });
    await prueba(d, "Word", async () => {
      const f = toDocxFiles(obra, "A4", a, lang); await guarda("docx", await zip(f));
      return validarDocx(f).join("; ") || xmlMal(f) || faltan(mias, palabras(f["word/document.xml"].replace(/<w:p[ >]/g, " $&").replace(/<w:br\/>/g, " ").replace(/<\/?w:(r|t|rPr|b|i)\b[^>]*>/g, "")));
    });
    await prueba(d, "EPUB", async () => {
      const f = toEpubFiles(obra, lang, a); await guarda("epub", await zip(f));
      return validarEpub(f).join("; ") || xmlMal(f) || faltan(mias, palabras(Object.entries(f).filter(([k]) => /\/s\d+\.xhtml$/.test(k)).map(([, v]) => v.replace(/<\/?(em|strong)>/g, "")).join(" ")));
    });
    await prueba(d, "PDF", async () => {
      const b = obra.kind === "script" ? await guionPdf(obra, "A4", lang) : await maquetaPdf(componer(obra, a, familia, lang), familia, { titulo: obra.title, autor: obra.meta?.author });
      await guarda("pdf", b); return validarPdf(b).join("; ");
    });
    if (obra.kind !== "script" && obra === p.book && mias.length) await prueba(d, "Word de ida y vuelta", async () => {
      const doc = leerDocumento("x.docx", await zip(toDocxFiles(obra, "A4", undefined, lang))), v = estructura(doc.bloques, "x");
      if (doc.avisos.some((x) => x.que === "escenas")) return; // el importador ya avisa de los títulos que no conserva
      const w = (e) => e.map((x) => `${x.titulo} ${x.html} ${w(x.hijos)}`).join(" ");
      return faltan(mias, palabras(w(v)));
    });
  }
  console.log(`  ${n}: ${totalWords(p.book)} palabras, ${hojas.length} textos`);
}

// Dañados: un error con código o un proyecto que se puede usar. Nunca una excepción ni un proyecto que rompa la app.
for (const [n, bytes] of lista("danados")) await prueba(`danados/${n}`, "abrir", async () => {
  const r = await leerProyecto(bytes.toString("utf8"));
  if (!r.ok) return r.error.code && r.error.message ? "" : "error sin código";
  const p = r.value.project, ids = [];
  const w = (x) => { ids.push(x.id); if (typeof x.title !== "string") throw new Error("nodo sin título"); x.children.forEach(w); };
  w(p.book);
  if (ids.some((i) => typeof i !== "string" || !i)) return "se abre con nodos sin id";
  if (new Set(ids).size !== ids.length) return "se abre con ids repetidos";
  scenes(p.book); totalWords(p.book); toMarkdown(p.book); toEpubFiles(p.book); analizar(p.book, p.cards, leerHistoria(p.ext));
});

for (const [n, bytes] of lista("importar")) await prueba(`importar/${n}`, "leer", async () => {
  const r = leerDocumento(n, new Uint8Array(bytes));
  const e = estructura(r.bloques, n.replace(/\.[^.]+$/, ""));
  writeFileSync(`corpus/salida/importado-${n}.json`, JSON.stringify({ avisos: r.avisos, estructura: e }, null, 1));
  return e.length ? "" : "sin capítulos";
});

if (lentos.length) console.log(`\nLentos (más de 1,5 s):\n  ${lentos.join("\n  ")}`);
console.log(`\n${hechas} comprobaciones, ${fallos.length} fallos.`);
if (fallos.length) { console.error("  " + fallos.join("\n  ")); process.exit(1); }
