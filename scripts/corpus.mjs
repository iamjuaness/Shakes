// Comprueba la app contra un corpus local de proyectos (carpeta corpus/, fuera de git). Uso: npm run corpus [filtro]
// El filtro es una expresión regular sobre el nombre del archivo: sirve para repartir el corpus entre varios procesos.
// corpus/proyectos: deben abrir sin perder texto y exportar a todos los formatos. corpus/danados: abrir sin fallar o dar un error claro.
// corpus/importar: Word, Markdown y texto. Puedes copiar ahí tus propios archivos: la prueba no los modifica.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { ancla, quitarAncla } from "../src/anclas.ts";
import { leerProyecto, serializar } from "../src/core/format/archivo.ts";
import { rescatar } from "../src/core/format/rescate.ts";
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
import { guionPdf } from "../src/guion/pdf.ts";
import { estructura, leerDocumento } from "../src/importar.ts";
import { leerFecha } from "../src/fecha.ts";
import { textoDe } from "../src/texto.ts";
import { tramoDe, tramosDe } from "../src/tramos.ts";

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
const palabras = (html) => (html.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uffff]|[\ud800-\udbff](?![\udc00-\udfff])/g, "").replace(/<\/?(strong|em|b|i|u|s|code|a|span|ins|del|cite)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENT[e]).normalize("NFC").match(/[\p{L}\p{N}]+/gu) ?? []).map((x) => x.toLowerCase());
const cuenta = (ws) => { const m = new Map(); for (const w of ws) m.set(w, (m.get(w) ?? 0) + 1); return m; };
// Palabras de `a` que faltan en `b` (con su número de apariciones).
const faltan = (a, b) => { const y = cuenta(b), out = []; for (const [w, n] of cuenta(a)) if ((y.get(w) ?? 0) < n) out.push(`${w}×${n - (y.get(w) ?? 0)}`); return out.length ? `faltan ${out.length} palabras: ${out.slice(0, 8).join(", ")}` : ""; };
const textos = (raw) => { const o = []; const w = (x) => { if (!x) return; if (typeof x.content === "string") o.push(x.content); (x.children ?? []).forEach(w); }; w(raw.book ?? raw); return o.join(" "); };
const xmlMal = (files) => Object.entries(files).filter(([k]) => /\.(xml|xhtml|opf|rels)$/.test(k)).flatMap(([k, v]) => {
  const e = new DOMParser().parseFromString(typeof v === "string" ? v : new TextDecoder().decode(v), "application/xml").querySelector("parsererror");
  return e ? [`${k}: ${e.textContent.replace(/\s+/g, " ").slice(0, 160)}`] : [];
}).slice(0, 3).join(" | ");

// QA-03: what the migration to the format 3 must not lose. `viejo`: the file before, `p`: the project after.
const NADA = "zzz una cita que no está en ningún capítulo";
// Before 1.0, a chapter had its scenes as nodes. Now each one is a cut of the chapter, with the same id.
const conHojas = (raiz) => nodosDe(raiz).some((x) => x.kind === "chapter" && x.children?.some((h) => h.kind === "scene"));
const nodosDe = (raiz) => { const o = []; const w = (x) => { o.push(x); (x.children ?? []).forEach(w); }; w(raiz); return o; };
// The same project with work for the migration: comments with their quotes, data and dates in each chapter, and links to the chapters.
function conTrabajo(raw) {
  const j = structuredClone(raw), caps = nodosDe(j.book).filter((x) => typeof x.content === "string" && !x.children?.length), ficha = j.cards?.[0]?.id, comentarios = [];
  caps.forEach((c, i) => {
    const s = textoDe(c.content).replace(/\n+$/, ""), tercio = Math.floor(s.length / 3);
    if (!conHojas(j.book)) for (const [k, cita] of [s.slice(tercio, tercio + 40), s.slice(tercio + 10, tercio + 25), s.slice(0, 12), NADA].entries()) comentarios.push({ id: `qa ${i}:${k}`, cap: c.id, cita: cita.trim(), texto: "x", autor: "Bea", fecha: "" });
    c.date ??= ["1931-05-02", "Año 312", "-44-03-15", "Invierno del 31", "12:30"][i % 5];
    c.escena = { objetivo: "Llegar", ...(ficha ? { pov: ficha, presentes: [ficha] } : {}), ...c.escena };
  });
  const h = j.ext?.historia ?? {};
  j.ext = { ...j.ext, comentarios: [...(j.ext?.comentarios ?? []), ...comentarios], menciones: Object.fromEntries(caps.map((c) => [`${c.id}|${ficha}`, "si"])),
    historia: { tramas: [], conocimiento: [], hallazgos: {}, ...h, eventos: [...(h.eventos ?? []), ...caps.map((c, i) => ({ id: `ev${i}`, titulo: "Suceso", escenaId: c.id, fichas: ficha ? [ficha] : [], fecha: c.date }))] } };
  return j;
}
function migracion(viejo, p) {
  const mal = [], unidos = conHojas(viejo.book ?? viejo), falla = (que, ...x) => { if (mal.length < 5) mal.push([que, ...x].join(" ")); }, igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const antes = nodosDe(viejo.book ?? viejo), todos = nodosDe(p.book), ahora = unidos ? antes.map((x) => todos.find((y) => y.id === x.id) ?? {}) : todos, coms = viejo.ext?.comentarios ?? [], tarjetas = viejo.cards ?? [];
  if (!unidos && !igual(antes.map((x) => [x.id, x.kind, x.title]), ahora.map((x) => [x.id, x.kind, x.title]))) falla("the tree is not the same");
  // Text: the HTML is the same one if we take out what the migration adds.
  const sin = (html) => coms.reduce((h, c) => quitarAncla(h, c.id), html ?? "").replace(/ data-escena="[^"]*"/g, "");
  antes.forEach((x, i) => { if (unidos ? x.content && !sin(tramoDe(p.book, x.id)?.html).includes(x.content.replace(/<hr[^>]*>[\s\S]*/, "")) : sin(ahora[i]?.content) !== (x.content ?? "")) falla("the text changes in", x.id); });
  // Cards. The 1.x had the type in Spanish, and a relation only on one of the two cards.
  tarjetas.forEach((c, i) => { const { type: _, links = [], ...a } = c, b = p.cards[i] ?? {}; if (Object.entries(a).some(([k, v]) => !igual(v, b[k])) || links.some((l) => !b.links?.some((x) => igual(x, l)))) falla("the card changes:", c.name); });
  // Comments: all of them stay. Each one whose quote is in its chapter has its anchor there, on the same words.
  if (!igual(coms, p.ext?.comentarios ?? [])) falla("the comments are not the same");
  const junto = (s) => s.replace(/[\s\ufffc]/g, "");
  for (const c of coms) {
    const html = ahora.find((x) => x.id === c.cap)?.content ?? "", dentro = [], pila = [];
    for (const m of html.matchAll(/<(\/?)span\b[^>]*>|<[^>]*>|[^<]+/g)) if (m[0].startsWith("<span")) pila.push(m[0].includes(` data-c="${ancla(c.id)}"`)); else if (m[0] === "</span>") pila.pop(); else if (m[0][0] !== "<" && pila.includes(true)) dentro.push(m[0]);
    const cita = junto(c.cita), esta = !!cita && junto(textoDe(html)).includes(cita);
    if (junto(textoDe(dentro.join(""))) !== (esta ? cita : "")) falla("the anchor of", c.id, "is on", JSON.stringify(dentro.join("").slice(0, 60)));
  }
  // Scenes: each cut has its own id, and the data of the 2.x are in the first scene of their chapter.
  const ts = tramosDe(p.book), ids = ts.map((x) => x.id);
  if (new Set(ids).size !== ids.length) falla("two scenes have the same id");
  antes.forEach((x, i) => {
    const d = tramoDe(p.book, x.id)?.datos, f = x.date && leerFecha(x.date);
    if (ahora[i]?.date !== undefined || ahora[i]?.escena !== undefined) falla("a field of the 2.x stays in", x.id);
    for (const [k, v] of Object.entries(x.escena ?? {})) if (v !== "" && k !== "notas" && !(Array.isArray(v) && !v.length) && !igual(v, d?.[k])) falla("the scene loses", k, "in", x.id);
    if (x.escena?.notas && !d?.notas?.includes(x.escena.notas)) falla("the scene loses its notes in", x.id);
    if (x.date && !(f ? igual(d?.fecha, f) : d?.notas?.includes(x.date))) falla("the date", x.date, "is not in", x.id);
  });
  // References: what pointed to a chapter or to a card still finds it.
  const fichas = new Set(p.cards.map((c) => c.id)), hay = new Set(antes.map((x) => x.id)), busca = (id, que) => { if (hay.has(id) && !tramoDe(p.book, id)) falla(que, "does not find", id); };
  for (const e of p.ext?.historia?.eventos ?? []) { if (e.escenaId) busca(e.escenaId, "an event"); if (e.fichas?.some((x) => tarjetas.some((c) => c.id === x) && !fichas.has(x))) falla("an event loses a card"); }
  if ((p.ext?.historia?.eventos ?? []).length !== (viejo.ext?.historia?.eventos ?? []).length) falla("an event goes away");
  for (const e of p.ext?.historia?.conocimiento ?? []) if (e.escenaId) busca(e.escenaId, "a fact");
  for (const k of Object.keys(viejo.ext?.menciones ?? {})) { if (p.ext?.menciones?.[k] === undefined) falla("a decision about a mention goes away"); busca(k.split("|")[0], "a mention"); }
  // Versions: the same text.
  const hay3 = new Set(p.versions.map((v) => textos(v).replace(/<hr[^>]*>/g, "<hr>")));
  (viejo.versions ?? []).forEach((v, i) => { if (!hay3.has(textos(v).replace(/<hr[^>]*>/g, "<hr>"))) falla("the version", i, "changes"); });
  return mal.join(" · ");
}

mkdirSync("corpus/salida", { recursive: true });
for (const [n, bytes] of lista("proyectos")) {
  const texto = bytes.toString("utf8"), raw = JSON.parse(texto);
  let p;
  await prueba(n, "abrir", async () => { const r = await leerProyecto(texto); if (!r.ok) return r.error.message; p = r.value.project; });
  if (!p) continue;
  const todo = textos(raw), hojas = scenes(p.book).map((s) => s.scene);
  await prueba(n, "conserva el texto", () => faltan(palabras(todo), palabras(hojas.map((h) => h.content ?? "").join(" "))));
  await prueba(n, "conserva fichas y versiones", async () => (p.cards.length !== (raw.cards ?? []).length ? "cambia el número de fichas" : (raw.versions ?? []).length > p.versions.length ? "pierde versiones" : ""));
  await prueba(n, "QA-03: migración", () => migracion(raw, p));
  await prueba(n, "QA-03: migración con comentarios, fechas y enlaces", async () => {
    const viejo = conTrabajo(raw.book ? raw : { book: raw }), r = await leerProyecto(JSON.stringify(viejo));
    if (!r.ok) return r.error.message;
    const nuevo = r.value.project, mal = migracion(viejo, nuevo);
    if (mal) return mal;
    const texto3 = await serializar(nuevo, 6, true), otra = await leerProyecto(texto3); // the second time, the file is a format 3 and nothing changes
    return JSON.parse(texto3).schemaVersion !== 3 ? "the file is not a format 3" : !otra.ok ? otra.error.message : ["book", "cards", "ext"].find((k) => JSON.stringify(otra.value.project[k]) !== JSON.stringify(nuevo[k])) ?? "";
  });
  await prueba(n, "guardar y reabrir", async () => { const r = await leerProyecto(await serializar(p, 5, true)); return !r.ok ? r.error.message : JSON.stringify(r.value.project.book) !== JSON.stringify(p.book) ? "el libro cambia" : JSON.stringify(r.value.project.ext) !== JSON.stringify(p.ext) ? "ext cambia" : ""; });
  await prueba(n, "rescatar cortado al 50 %", async () => {
    const s = await serializar(p, 5, true), corte = s.slice(0, s.length / 2), completos = hojas.filter((h) => corte.includes(JSON.stringify(h)));
    if (!completos.length) return "";
    const vistos = new Map(scenes(rescatar(corte)?.project.book ?? { children: [] }).map((x) => [x.scene.id, x.scene.content]));
    const mal = completos.filter((h) => (vistos.get(h.id) ?? "") !== (h.content ?? ""));
    return mal.length ? `faltan ${mal.length} de ${completos.length} capítulos` : "";
  });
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
