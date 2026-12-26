// Exportadores. Los builders son puros (devuelven {ruta: contenido}); `zip` empaqueta con fflate cargado bajo demanda.
import type { Node } from "./tree.ts";
import { conTexto, esObra, level as LV, lineaMeta, trozosNota, type Meta } from "./tree.ts";
import { esBibliografia } from "./investigacion/citas.ts";
import type { Ajustes } from "./maqueta/ajustes.ts";
import { entradaDe, finales, ordenarEntradas, preliminares, rotulos, type Preliminar } from "./maqueta/preliminares.ts";
import { bytesDe, coverOf, envolver, parseBlocks, xml, xmlAttr, type Block, type Imagen, type Run } from "./leerHtml.ts";
import { SEP } from "./word.ts";
export { bytesDe, parseBlocks, vineta, type Block, type Fila, type Imagen, type Run } from "./leerHtml.ts";
export { toDocxFiles, type OpcionesDocx, type Papel } from "./word.ts";

// Niveles de encabezado relativos a la raíz exportada: un libro empieza en 1; una saga o un universo, en 1 y sus libros en 2.
const lv = (n: Node, base: number) => Math.min(6, LV[n.kind] - base);
const fichaXhtml = (n: Node) => {
  const l = lineaMeta(n.meta);
  return n.meta && (l || n.meta.blurb) ? `<div class="ficha">${l ? `<p>${xml(l)}</p>` : ""}${n.meta.blurb ? `<p>${xml(n.meta.blurb)}</p>` : ""}</div>` : "";
};
const head = (tag: string, nivel: number) => Math.min(6, +tag[1] + nivel); // h1 dentro de un capítulo de nivel 3 -> encabezado 4
const SP_CSS = ".sp-heading,.sp-character,.sp-transition{text-transform:uppercase}.sp-character{margin:1em 0 0 2.3in;text-indent:0}.sp-paren{margin:0 0 0 1.75in;width:2in;text-indent:0}.sp-dialogue{margin:0 0 1em 1.1in;width:3.5in;text-indent:0}.sp-transition{text-align:right}.guion p{text-align:left;text-indent:0;margin:0 0 1em}.guion{font-family:'Courier Prime','Courier New',Courier,monospace}";

// ---------- XHTML (EPUB y PDF) ----------
// En el EPUB las notas van como ventanas emergentes al final del archivo y las imágenes como archivos; en el HTML de
// una sola página (sin `ctx`) las notas quedan entre corchetes y las imágenes incrustadas.
// entrada: the anchor of the entries of the index that a piece of text has. escena: the anchor of a scene cut.
export interface Xhtml { nota: (texto: string) => string; imagen: (i: Imagen) => string; entrada: (ids: string[]) => string; escena: (id: string) => string }
const enIdioma = (lang: string, x: string) => `<span lang="${xmlAttr(lang)}" xml:lang="${xmlAttr(lang)}">${x}</span>`;
const conLineas = (nota: string) => trozosNota(nota).map((x) => (x.i ? `<em>${xml(x.t)}</em>` : xml(x.t))).join("").replace(/\n/g, "<br/>"); // a footnote can have more than one line (EDI-07)
const formato = (r: Run, t: string) => (r.cod ? `<code>${t}</code>` : [r.s && "s", r.u && "u", r.i && "em", r.b && "strong"].reduce<string>((x, e) => (e ? `<${e}>${x}</${e}>` : x), t));
function inline(runs: Run[], ctx?: Xhtml): string {
  let out = "", href: string | undefined;
  for (const r of [...runs, {} as Run]) {
    if (r.href !== href) { out += (href ? "</a>" : "") + (r.href ? `<a href="${xmlAttr(r.href)}">` : ""); href = r.href; }
    if (r.nota !== undefined) out += ctx ? ctx.nota(r.nota) : `<small class="nota"> [${conLineas(r.nota)}]</small>`;
    else if (r.t) { const x = r.t === "\n" ? "<br/>" : formato(r, xml(r.t)); out += (r.idx && ctx ? ctx.entrada(r.idx) : "") + (r.lang ? enIdioma(r.lang, x) : x); }
  }
  return out;
}
const une = ([c, r]: [number, number] = [1, 1]) => (c > 1 ? ` colspan="${c}"` : "") + (r > 1 ? ` rowspan="${r}"` : "");
// `data-tam` and `data-donde`: only for the page alone, which Shakes can read again.
function foto(i: Imagen, ctx?: Xhtml): string {
  const img = `<img src="${xmlAttr(ctx ? ctx.imagen(i) : i.src)}" alt="${xmlAttr(i.alt)}" style="width:${i.tam ? 100 : i.ancho}%"${ctx ? "" : (i.tam ? ` data-tam="${i.tam}"` : "") + (i.donde ? ` data-donde="${i.donde}"` : "")}/>`;
  return i.pie ? `<figure class="imagen">${img}<figcaption>${xml(i.pie)}</figcaption></figure>` : `<div class="imagen">${img}</div>`;
}
const lineasDe = (b: Block) => xml(b.runs.map((r) => r.t).join("")); // the text of a block of code

export function xhtmlBody(n: Node, base = LV[n.kind] - 1, i = 0, ctx?: Xhtml): string {
  const sep = (id = "") => `<p${id} style="text-align:center;text-indent:0">${SEP}</p>`, nivel = lv(n, base);
  const h = n.kind !== "scene" ? (n.title.trim() ? `<h${nivel}>${xml(n.title)}</h${nivel}>` : "") : i > 0 ? sep() : "";
  const celda = (bs: Block[]) => (bs.length > 1 ? cuerpo(bs) : bs.map((b) => inline(b.runs, ctx)).join(""));
  const pieza = (b: Block): string => {
    const x = inline(b.runs, ctx), sub = /^h(\d)$/.exec(b.tag)?.[1];
    return b.tag === "hr" ? sep(b.escena && ctx?.escena(b.escena))
      : b.tag === "salto" ? '<hr class="salto"/>'
      : b.img ? foto(b.img, ctx)
      : b.filas ? `<table>${b.filas.map((f) => `<tr>${f.celdas.map((c, k) => `<${f.cab ? "th" : "td"}${une(f.une?.[k])}>${celda(c)}</${f.cab ? "th" : "td"}>`).join("")}</tr>`).join("")}</table>`
      : b.sp ? `<p class="sp-${b.sp}">${x}</p>`
      : sub ? `<h${head(b.tag, nivel)} class="sub${sub}">${x}</h${head(b.tag, nivel)}>`
      : b.tag === "pre" ? `<pre><code>${lineasDe(b)}</code></pre>`
      : `<p${b.ref ? ' class="ref"' : ""}>${x}</p>`;
  };
  const cuerpo = (bs: Block[]) => envolver(bs.map((b) => ({ html: pieza(b), cajas: b.cajas })));
  return h + fichaXhtml(n) + (conTexto(n.kind) ? cuerpo(parseBlocks(n.content)) : "") + n.children.map((c, j) => xhtmlBody(c, base, j, ctx)).join("");
}

const page = (title: string, body: string, guion = false, lang = "es") =>
  `<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${xmlAttr(lang)}" xml:lang="${xmlAttr(lang)}"><head><meta charset="utf-8"/><title>${xml(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/>${guion ? `<style>${SP_CSS}</style>` : ""}</head><body${guion ? ' class="guion"' : ""}>${body}</body></html>`;
const SALTO_CSS = "hr.salto{border:0;height:0;margin:0;break-after:page;page-break-after:always}figure{margin:1em 0}figcaption{font-size:.85em;font-style:italic;text-align:center}";
const EPUB_CSS = "body{font-family:serif;line-height:1.4}h1,h2,h3,h4,h5{text-align:center;margin:2em 0 1.2em;page-break-after:avoid}p{margin:0;text-indent:1.4em;text-align:justify;hyphens:auto;-webkit-hyphens:auto;orphans:2;widows:2}h1+p,h2+p,h3+p,h4+p,h5+p,blockquote p,li p,td p,th p{text-indent:0}ul,ol{margin:.8em 0;padding-left:1.6em}pre{white-space:pre-wrap;font-size:.9em;margin:1em 0}blockquote{margin:1em 2em}p.ref{margin:0 0 .6em 2em;text-indent:-2em;text-align:left;hyphens:manual;-webkit-hyphens:manual;overflow-wrap:break-word}.ficha p{text-indent:0;text-align:center;font-style:italic}.imagen{text-align:center;margin:1em 0}.imagen img{max-width:100%}table{border-collapse:collapse;width:100%;margin:1em 0}td,th{border:1px solid #888;padding:.3em;text-align:left;vertical-align:top}aside p{text-indent:0;font-size:.9em}.pre{text-align:center;margin-top:25%}.pre p{text-indent:0;text-align:center}.titulo{font-size:2em}.subtitulo{font-size:1.3em;font-style:italic}.autor{font-size:1.3em;margin-top:2em}.sello{margin-top:4em}.cursiva{font-style:italic}.pequeno{font-size:.8em;text-align:left}.creditos p{text-align:left;min-height:1em}dt{font-weight:bold;margin-top:.6em}dd{margin:0 0 0 1.4em}.indice ul{list-style:none;margin:0;padding-left:1.2em}.notas p{text-indent:0;font-size:.9em;margin:0 0 .4em}" + SALTO_CSS;

// ---------- EPUB (MAQ-09) ----------
// What a part of the book is, for a screen reader: `epub:type` and its `role`. A chapter with one of these titles is not a chapter like the others.
const SEGUN_TITULO: [RegExp, string][] = [[/^(?:prologo|prologue|prolog)\b/, "prologue"], [/^(?:epilogo|epilogue|epilog)\b/, "epilogue"], [/^(?:prefacio|preface|vorwort|prefazione)\b/, "preface"], [/^foreword\b/, "foreword"], [/^(?:introduccion|introduction|einleitung|introducao|introduzione)\b/, "introduction"], [/^(?:apendice|anexo|appendix|appendice|anhang)\b/, "appendix"]];
const CON_ROL = new Set(["prologue", "epilogue", "preface", "foreword", "introduction", "appendix", "chapter", "part", "bibliography", "dedication", "epigraph", "endnotes", "glossary", "index", "acknowledgments"]);
const DE_PRELIMINAR: Record<Preliminar["id"], string> = { anteportada: "halftitlepage", portada: "titlepage", creditos: "copyright-page", dedicatoria: "dedication", epigrafe: "epigraph" };
const DE_FINAL = { glosario: "glossary", gracias: "acknowledgments", autor: "" };
function tipoDe(n: Node): string {
  if (esBibliografia(n)) return "bibliography";
  if (n.kind === "chapter") { const x = n.title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim(); return SEGUN_TITULO.find(([re]) => re.test(x))?.[1] ?? "chapter"; }
  return n.kind === "part" || n.kind === "act" ? "part" : esObra(n.kind) ? "volume" : "";
}
const parte = (tipo: string, dentro: string, clase = "") => `<section${tipo ? ` epub:type="${tipo}"${CON_ROL.has(tipo) ? ` role="doc-${tipo}"` : ""}` : ""}${clase ? ` class="${clase}"` : ""}>${dentro}</section>`;

// What a shop and a library ask for. The roles are the ones of the list MARC of the Library of Congress.
const PAPELES: [RegExp, string][] = [[/tradu|transl|übers/i, "trl"], [/ilustr|illustr/i, "ill"], [/pr[óo]log|foreword|vorwort|préface/i, "aui"], [/correc|proof|korrekt/i, "pfr"], [/edi[ct]|édit|lektor/i, "edt"], [/dise[ñn]|design|graf/i, "bkd"], [/foto|photo/i, "pht"], [/narra|locu|erz[äa]hl/i, "nrt"]];
const personas = (m: Meta) => (m.colaboradores ?? "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const k = l.lastIndexOf(","), papel = k > 0 ? l.slice(k + 1).trim() : ""; return { nombre: k > 0 ? l.slice(0, k).trim() : l, papel: PAPELES.find(([re]) => re.test(papel))?.[1] }; });
const materias = (m: Meta) => (m.materias ?? "").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
const ACCESO: Record<string, [string, string, string]> = {
  es: ["El texto se puede ampliar y leer en voz alta. El orden de lectura es el del libro. El índice lleva a cada parte y a cada capítulo.", "Las imágenes tienen texto alternativo.", "Algunas imágenes no tienen texto alternativo."],
  en: ["The text can change its size, and a screen reader can read it. The reading order is the one of the book. The table of contents goes to each part and to each chapter.", "The images have alternative text.", "Some images do not have alternative text."],
};
function metadatos(book: Node, lang: string, a: Ajustes | undefined, { fotos, sinAlt, indice }: { fotos: number; sinAlt: number; indice: boolean }): string {
  const m = book.meta ?? {}, isbn = (a?.isbn || m.isbn || "").replace(/[\s-]/g, ""), dc = (k: string, v?: string, id = "") => (v?.trim() ? `<dc:${k}${id ? ` id="${id}"` : ""}>${xml(v.trim())}</dc:${k}>` : ""), prop = (p: string, v: string, mas = "") => `<meta property="${p}"${mas}>${xml(v)}</meta>`;
  const acceso = ACCESO[lang.slice(0, 2).toLowerCase()] ?? ACCESO.en;
  return `<dc:identifier id="id">${/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(book.id) ? "urn:uuid:" : "shakes:"}${xml(book.id)}</dc:identifier>${isbn ? `<dc:identifier id="isbn">urn:isbn:${xml(isbn)}</dc:identifier>` : ""}`
    + dc("title", book.title.trim() || "—") + dc("language", lang) + dc("creator", m.author, "autor") + (m.author?.trim() ? prop("role", "aut", ' refines="#autor" scheme="marc:relators"') : "")
    + personas(m).map(({ nombre, papel }, k) => dc("contributor", nombre, `col${k + 1}`) + (papel ? prop("role", papel, ` refines="#col${k + 1}" scheme="marc:relators"`) : "")).join("")
    + dc("publisher", a?.editorial || m.editorial) + dc("description", m.blurb) + materias(m).map((x) => dc("subject", x)).join("") + dc("rights", m.derechos) + (/^\d{4}(-\d\d){0,2}$/.test(m.year?.trim() ?? "") ? dc("date", m.year) : "")
    + (m.coleccion?.trim() ? prop("belongs-to-collection", m.coleccion.trim(), ' id="serie"') + prop("collection-type", "series", ' refines="#serie"') + (/^\d+(\.\d+)*$/.test(m.numero?.trim() ?? "") ? prop("group-position", m.numero!.trim(), ' refines="#serie"') : "") : "")
    + prop("dcterms:modified", new Date().toISOString().replace(/\.\d+Z$/, "Z"))
    + ["textual", ...(fotos ? ["visual"] : [])].map((x) => prop("schema:accessMode", x)).join("") + (sinAlt ? prop("schema:accessModeSufficient", "textual,visual") : prop("schema:accessModeSufficient", "textual"))
    + ["tableOfContents", "readingOrder", "structuralNavigation", "displayTransformability", ...(fotos && !sinAlt ? ["alternativeText"] : []), ...(indice ? ["index"] : [])].map((x) => prop("schema:accessibilityFeature", x)).join("")
    + prop("schema:accessibilityHazard", "none") + prop("schema:accessibilitySummary", [acceso[0], ...(fotos ? [acceso[sinAlt ? 2 : 1]] : [])].join(" "));
}

interface Punto { hondo: number; href: string; titulo: string }
// Points one after the other, with their depth -> lists inside lists.
function anidar(xs: Punto[]): string {
  let out = "";
  for (let k = 0, j; k < xs.length; k = j) {
    for (j = k + 1; j < xs.length && xs[j].hondo > xs[k].hondo; ) j++;
    out += `<li><a href="${xs[k].href}">${xml(xs[k].titulo)}</a>${j > k + 1 ? anidar(xs.slice(k + 1, j)) : ""}</li>`;
  }
  return `<ol>${out}</ol>`;
}

export function toEpubFiles(book: Node, lang = "es", ajustes?: Ajustes): Record<string, string | Uint8Array> {
  const cover = coverOf(book), L = rotulos(lang, ajustes?.rotulos), notasEn = ajustes?.notas ?? "pie", titulo = book.title.trim() || "—";
  const files: Record<string, string | Uint8Array> = {
    mimetype: "application/epub+zip",
    "META-INF/container.xml": `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
    "OEBPS/style.css": EPUB_CSS,
  };
  const guion = book.kind === "script";
  const conPreliminares = !!ajustes && !guion && esObra(book.kind) && book.children.length > 0;
  // Una sección (archivo) por capítulo: las partes y los libros de una saga tienen la suya, solo con su título.
  // `hondo`: its depth in the index. Without it, the section is not there. `dentro`: the scenes with a title.
  interface Seccion { archivo: string; titulo: string; tipo: string; body: string; hondo?: number; dentro: Punto[] }
  const secs: Seccion[] = [], finalNotas: string[] = [], entradas = new Map<string, { href: string; titulo: string }[]>();
  const imagenes: string[] = [];
  let notas: string[] = [], numero = 0, sinAlt = 0, anclas = 0, vistas = new Set<string>(), titulos = new Map<string, string>(), aqui: Seccion | undefined; // las notas del archivo en curso
  const ctx: Xhtml = {
    nota: (t) => {
      const n = ++numero, aparte = notasEn === "final", texto = conLineas(t);
      if (notasEn === "pie") notas.push(`<aside epub:type="footnote" role="doc-footnote" id="n${n}"><p>${n}. ${texto}</p></aside>`);
      else (aparte ? finalNotas : notas).push(`<p id="n${n}"><a role="doc-backlink" href="${aparte ? aqui!.archivo : ""}#r${n}">${n}</a>. ${texto}</p>`);
      return `<sup><a epub:type="noteref" role="doc-noteref" id="r${n}" href="${aparte ? "notas.xhtml" : ""}#n${n}">${n}</a></sup>`;
    },
    imagen: (i) => {
      if (!i.alt.trim()) sinAlt++;
      if (!i.src.startsWith("data:image/jpeg;base64,")) return i.src;
      const n = imagenes.push(`img${imagenes.length + 1}.jpg`);
      files[`OEBPS/img${n}.jpg`] = bytesDe(i.src);
      return `img${n}.jpg`;
    },
    // The index has one link for each chapter: the first time that the entry is there.
    entrada: (ids) => (ajustes?.analitico ? ids.map(entradaDe).filter((x) => x && !vistas.has(x)).map((x) => {
      vistas.add(x);
      entradas.set(x, [...(entradas.get(x) ?? []), { href: `${aqui!.archivo}#x${++anclas}`, titulo: aqui!.titulo }]);
      return `<span id="x${anclas}"></span>`;
    }).join("") : ""),
    escena: (id) => { const x = titulos.get(id); if (!x) return ""; const k = aqui!.dentro.push({ hondo: aqui!.hondo! + 1, href: `${aqui!.archivo}#e${aqui!.dentro.length + 1}`, titulo: x }); return ` id="e${k}"`; },
  };
  const seccion = (tituloSec: string, tipo: string, hondo: number | undefined, hacer: () => string, archivo = `s${secs.length + 1}.xhtml`) => {
    notas = []; vistas = new Set();
    aqui = { archivo, titulo: tituloSec, tipo, body: "", hondo, dentro: [] };
    const body = hacer();
    secs.push({ ...aqui, body: body + (notasEn === "pie" ? notas.join("") : notas.length ? parte("endnotes", `<h${Math.min(6, (hondo ?? 0) + 3)}>${xml(L.notas)}</h${Math.min(6, (hondo ?? 0) + 3)}>${notas.join("")}`, "notas") : "") });
  };
  let cuenta = 0;
  const partir = (n: Node, k: number, hondo: number) => {
    const contenedor = !conTexto(n.kind) && n.children.length > 0, tipo = tipoDe(n);
    if (n.kind === "chapter") cuenta++;
    titulos = new Map(ajustes?.escenas ? Object.entries(n.escenas ?? {}).flatMap(([id, x]) => (x.titulo?.trim() ? [[id, x.titulo.trim()] as const] : [])) : []);
    const primera = finalNotas.length;
    seccion(n.title.trim() || `${L.cap} ${cuenta || k + 1}`, tipo, hondo, () => {
      const inicial = titulos.get(n.inicial ?? n.id), x = xhtmlBody(contenedor ? { ...n, children: [] } : n, LV[book.kind] - 1, k, ctx);
      if (inicial) aqui!.dentro.unshift({ hondo: hondo + 1, href: `${aqui!.archivo}#e0`, titulo: inicial });
      return inicial ? `<div id="e0">${x}</div>` : x;
    });
    if (finalNotas.length > primera) finalNotas.splice(primera, 0, `<h3>${xml(secs[secs.length - 1].titulo)}</h3>`);
    if (contenedor) n.children.forEach((c, j) => partir(c, j, hondo + 1));
  };
  if (conPreliminares) for (const p of preliminares(book, ajustes!, lang))
    secs.push({ archivo: `s${secs.length + 1}.xhtml`, titulo: p.titulo.trim() || titulo, tipo: DE_PRELIMINAR[p.id], dentro: [], body: p.lineas.map((l) => `<p class="${l.como ?? ""}">${xml(l.s)}</p>`).join("") });
  const primera = secs.length;
  if (book.children.length) book.children.forEach((c, k) => partir(c, k, 0));
  else seccion(titulo, tipoDe(book), 0, () => xhtmlBody(book, undefined, 0, ctx));
  if (book.children.length && !conPreliminares) secs[primera].body = `<h1>${xml(titulo)}</h1>${secs[primera].body}`;
  if (finalNotas.length) seccion(L.notas, "endnotes", 0, () => `<h2>${xml(L.notas)}</h2>${finalNotas.join("")}`, "notas.xhtml");
  if (conPreliminares) for (const f of finales(ajustes!, lang)) seccion(f.titulo, DE_FINAL[f.id], 0, () => `<h2>${xml(f.titulo)}</h2>${f.terminos ? `<dl>${f.terminos.map(([t, x]) => `<dt>${xml(t)}</dt><dd>${xml(x)}</dd>`).join("")}</dl>` : f.parrafos.map((t) => `<p>${xml(t)}</p>`).join("")}`);
  if (entradas.size) {
    const claves = ordenarEntradas(entradas.keys(), lang), rama = (de: string[]): string => {
      const hijas = claves.filter((c) => c.length === de.length + 1 && de.every((x, k) => c[k] === x));
      return hijas.length ? `<ul>${hijas.map((c) => `<li>${xml(c[c.length - 1])}${(entradas.get(c.join("!")) ?? []).map((x, k) => `${k ? ", " : ": "}<a href="${x.href}">${xml(x.titulo)}</a>`).join("")}${rama(c)}</li>`).join("")}</ul>` : "";
    };
    seccion(L.analitico, "index", 0, () => `<h2>${xml(L.analitico)}</h2><div class="indice">${rama([])}</div>`);
  }
  secs.forEach((s, i) => (files[`OEBPS/${s.archivo}`] = page(s.titulo, parte(s.tipo, s.body, i < primera ? `pre ${s.tipo === "copyright-page" ? "creditos" : s.tipo}` : s.tipo === "endnotes" ? "notas" : ""), guion, lang)));
  if (cover) {
    files[`OEBPS/cover.${cover.ext}`] = cover.data;
    files["OEBPS/cover.xhtml"] = page(titulo, `<section epub:type="cover" style="text-align:center"><img role="doc-cover" src="cover.${cover.ext}" alt="${xmlAttr(`${L.cubierta}: ${titulo}`)}" style="max-width:100%;max-height:100%"/></section>`, false, lang);
  }
  // The places that a reader goes to directly: the cover, the title page, the start of the text and the parts at the end.
  const senas = [...(cover ? [["cover", "cover.xhtml", L.cubierta]] : []), ...secs.slice(0, primera).filter((s) => s.tipo === "titlepage" || s.tipo === "copyright-page").map((s) => [s.tipo, s.archivo, s.titulo]), ["bodymatter", secs[primera].archivo, secs[primera].titulo], ...secs.filter((s) => ["bibliography", "endnotes", "glossary", "index", "acknowledgments"].includes(s.tipo)).map((s) => [s.tipo, s.archivo, s.titulo])];
  const puntos = secs.flatMap((s): Punto[] => (s.hondo === undefined ? [] : [{ hondo: s.hondo, href: s.archivo, titulo: s.titulo }, ...s.dentro]));
  files["OEBPS/nav.xhtml"] = page(L.indice, `<nav epub:type="toc" role="doc-toc" id="toc"><h1>${xml(L.indice)}</h1>${anidar(puntos)}</nav><nav epub:type="landmarks" hidden=""><ol>${senas.map(([tipo, href, x]) => `<li><a epub:type="${tipo}" href="${href}">${xml(x)}</a></li>`).join("")}</ol></nav>`, false, lang);
  const idDe = (s: Seccion) => s.archivo.replace(".xhtml", "");
  files["OEBPS/content.opf"] = `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="${xmlAttr(lang)}"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/">${metadatos(book, lang, ajustes, { fotos: imagenes.length, sinAlt, indice: entradas.size > 0 })}</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>${cover ? `<item id="cover-image" href="cover.${cover.ext}" media-type="image/${cover.mime}" properties="cover-image"/><item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>` : ""}${secs.map((s) => `<item id="${idDe(s)}" href="${s.archivo}" media-type="application/xhtml+xml"/>`).join("")}${imagenes.map((n, i) => `<item id="img${i + 1}" href="${n}" media-type="image/jpeg"/>`).join("")}</manifest><spine>${cover ? '<itemref idref="cover"/>' : ""}${secs.map((s) => `<itemref idref="${idDe(s)}"/>`).join("")}</spine></package>`;
  return files;
}

// ---------- HTML (una sola página; el PDF lo genera src/maqueta) ----------
// `data-capitulo` says that the file is from Shakes, and the level of the title of a chapter: the import (EXP-06) uses it.
export const printHtml = (book: Node, lang = "es") =>
  `<!doctype html><html lang="${xmlAttr(lang)}"><head><meta charset="utf-8"/><title>${xml(book.title)}</title>${book.meta?.author ? `<meta name="author" content="${xmlAttr(book.meta.author)}"/>` : ""}${([["description", "blurb"], ["keywords", "materias"], ["dcterms.publisher", "editorial"], ["dcterms.identifier", "isbn"], ["dcterms.rights", "derechos"], ["dcterms.date", "year"]] as const).map(([k, v]) => (book.meta?.[v]?.trim() ? `<meta name="${k}" content="${xmlAttr(book.meta[v]!.trim())}"/>` : "")).join("")}<meta name="generator" content="Shakes"/><style>
body{font:12pt/1.6 Georgia,serif;margin:0}.imagen{text-align:center}.imagen img{max-width:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #888;padding:.3em}h1{text-align:center;margin:30vh 0 0;font-size:30pt}h2{page-break-before:always;font-size:20pt}h3{margin-top:2em;font-size:15pt}h4{margin-top:1.5em;font-size:13pt}h5,h6{font-size:12pt}p{margin:0 0 .8em;text-align:justify;text-indent:1.2em}p.ref{margin-left:2em;text-indent:-2em;text-align:left;overflow-wrap:break-word}blockquote{margin:1em 2em}li p,td p,th p,blockquote p{text-indent:0}pre{white-space:pre-wrap}.portada{page-break-after:always;text-align:center}.portada img{max-width:100%;max-height:95vh}.ficha{text-align:center;font-style:italic}.ficha p{text-indent:0;text-align:center}
${SALTO_CSS}${SP_CSS}
</style></head><body data-capitulo="${Math.min(6, LV.chapter - LV[book.kind] + 1)}"${book.kind === "script" ? ' class="guion"' : ""}>${coverOf(book) ? `<div class="portada"><img src="${coverOf(book)!.url}" alt="${xmlAttr(`${rotulos(lang).cubierta}: ${book.title}`)}"/></div>` : ""}${xhtmlBody(book)}</body></html>`;

export async function zip(files: Record<string, string | Uint8Array>): Promise<Uint8Array> {
  const { zipSync, strToU8 } = await import("fflate");
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(files)) out[k] = typeof v !== "string" ? v : k === "mimetype" ? [strToU8(v), { level: 0 }] : strToU8(v); // el EPUB exige mimetype sin comprimir y primero
  return zipSync(out);
}
