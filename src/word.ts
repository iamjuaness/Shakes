// Writes a Word file: the text with its formats and lists (EXP-01, EXP-02), the design of the PDF (EXP-03), the parts that Word knows (index,
// properties, notes, styles: EXP-07), and the recorded changes and the comments (REV-04). It is pure: each part is a text, and `zip`
// (export.ts) makes the file. `leerWord.ts` reads the same names. Test: node src/word.test.ts
import { ancla } from "./anclas.ts";
import { bytesDe, coverOf, parseBlocks, rejilla, xml, xmlAttr, type Block, type Caja, type Cover, type Fila, type Imagen, type Run } from "./leerHtml.ts";
import { FUENTES, type Ajustes } from "./maqueta/ajustes.ts";
import { entradaDe, finales, ordenarEntradas, preliminares, rotulos } from "./maqueta/preliminares.ts";
import type { Cambio } from "./registro.ts";
import type { Comentario } from "./revision.ts";
import { conTexto, esObra, etiqueta, htmlFinal, level as LV, lineaMeta, trozosNota, type Node } from "./tree.ts";

export type Papel = "A4" | "letter";
// diseno: the user chose a design for the PDF, and Word gets it. Without it, the file has only the pages before and after the text.
// revisiones: the text goes out with its recorded changes and its open comments. Without them, it is the final text.
export interface OpcionesDocx { diseno?: boolean; revisiones?: { cambios: Cambio[]; comentarios: Comentario[] } }

export const SEP = "* * *";
const CENTRO = '<w:jc w:val="center"/>';
// Industry format of a script (Courier 12, single space; 1.5" on the left, 1" on the other sides). Indents from the left margin, in twips
// (1" = 1440): a character at 3.8" from the edge, a dialogue at 2.6" and 3.5" wide, a parenthetical at 3.25", a transition on the right.
const SP: Record<string, string> = {
  heading: '<w:keepNext/><w:spacing w:before="240" w:after="240"/>',
  action: '<w:spacing w:after="240"/>',
  character: '<w:keepNext/><w:spacing w:before="240" w:after="0"/><w:ind w:left="3312"/>',
  paren: '<w:keepNext/><w:spacing w:after="0"/><w:ind w:left="2520" w:right="3240"/>',
  dialogue: '<w:spacing w:after="240"/><w:ind w:left="1584" w:right="2016"/>',
  transition: '<w:spacing w:after="240"/><w:jc w:val="right"/>',
};

interface Docx {
  base: number; cap: number; // cap: the level of the title of a chapter
  a?: Ajustes; manuscrito: boolean; poesia: boolean; // a: only with a design
  paginar: boolean; // each chapter starts on a new page
  ancho: number; alto: number; // of the text, in EMU
  entradas: Set<string> | null; // of the index (MAQ-10). null: the file has none
  seccionar: boolean; // each chapter is a section, thus its notes are at its end (MAQ-01)
  notas: string[]; nota: "footnote" | "endnote";
  imagenes: Imagen[]; enlaces: string[]; listas: Map<Caja, { id: number; nivel: number }>; marcas: { titulo: string; nivel: number }[];
  autor: string; ids: number; cambios?: Map<string, Cambio>; comentarios: Comentario[];
  bordes: Map<Run, { abren: number[]; cierran: number[] }>; // the first and the last piece of each comment
}

// ---------- Text ----------
const FORMATO: Record<string, string> = { bold: "<w:b/>", italic: "<w:i/>", strike: "<w:strike/>", underline: '<w:u w:val="single"/>' };
const quien = (d: Docx, id: string) => {
  const c = d.cambios?.get(id), fecha = c?.fecha && !Number.isNaN(Date.parse(c.fecha)) ? ` w:date="${new Date(c.fecha).toISOString().slice(0, 19)}Z"` : "";
  return `w:id="${++d.ids}" w:author="${xmlAttr(c?.autor || d.autor)}"${fecha}`;
};
function runXml(r: Run, d: Docx, tam = ""): string {
  const antes = r.formato === undefined ? undefined : d.cambios?.get(r.formato)?.antes ?? [];
  const cambio = antes ? `<w:rPrChange ${quien(d, r.formato!)}><w:rPr>${antes.includes("code") ? '<w:rStyle w:val="HTMLCode"/>' : ""}${["bold", "italic", "strike", "underline"].map((x) => (antes.includes(x) ? FORMATO[x] : "")).join("")}</w:rPr></w:rPrChange>` : "";
  const rpr = r.nota !== undefined ? `<w:rStyle w:val="${d.nota === "footnote" ? "Footnote" : "Endnote"}Reference"/>`
    : (r.cod ? '<w:rStyle w:val="HTMLCode"/>' : r.href ? '<w:rStyle w:val="Hyperlink"/>' : "") + (r.b ? FORMATO.bold : "") + (r.i ? FORMATO.italic : "") + (r.s ? FORMATO.strike : "") + tam + (r.u ? FORMATO.underline : "") + (r.lang ? `<w:lang w:val="${xmlAttr(r.lang)}"/>` : "") + cambio;
  const que = r.nota !== undefined ? `<w:${d.nota}Reference w:id="${d.notas.push(r.nota)}"/>` : r.t === "\n" ? "<w:br/>" : `<w:${r.del ? "delText" : "t"} xml:space="preserve">${xml(r.t)}</w:${r.del ? "delText" : "t"}>`;
  let out = `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}${que}</w:r>`;
  if (r.del) out = `<w:del ${quien(d, r.del)}>${out}</w:del>`;
  return r.ins ? `<w:ins ${quien(d, r.ins)}>${out}</w:ins>` : out;
}
// The field that says «this text is in the index». Word calculates the pages.
const sinTexto = (codigo: string) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${codigo} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
const entradaXml = (id: string) => sinTexto(`XE "${xml(id.replace(/["“”]/g, "'").split("!").map((x) => x.replace(/:/g, "\\:")).join(":"))}"`);
const abreCom = (n: number) => `<w:commentRangeStart w:id="${n}"/>`, cierraCom = (n: number) => `<w:commentRangeEnd w:id="${n}"/><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="${n}"/></w:r>`;
function runsXml(runs: Run[], d: Docx): string {
  let out = "", grupo = "", href: string | undefined;
  const cerrar = () => { if (grupo) out += href ? `<w:hyperlink r:id="rIdEnlace${(d.enlaces.includes(href) ? d.enlaces.indexOf(href) + 1 : d.enlaces.push(href))}">${grupo}</w:hyperlink>` : grupo; grupo = ""; };
  runs.forEach((r, k) => {
    if (d.entradas) for (const x of r.idx ?? []) if (!runs[k - 1]?.idx?.includes(x) && entradaDe(x)) { d.entradas.add(entradaDe(x)); grupo += entradaXml(entradaDe(x)); }
    if (r.href !== href) { cerrar(); href = r.href; }
    const x = d.bordes.get(r);
    grupo += (x?.abren ?? []).map(abreCom).join("") + runXml(r, d) + (x?.cierran ?? []).map(cierraCom).join("");
  });
  cerrar();
  return out;
}
// `props` keeps the order of the schema: keepNext, pageBreakBefore, numPr, spacing, ind, jc, outlineLvl. `marca`: the revision of the paragraph mark.
const p = (estilo: string | null, props: string, dentro: string, marca = "") => {
  const ppr = (estilo ? `<w:pStyle w:val="${estilo}"/>` : "") + props + (marca ? `<w:rPr>${marca}</w:rPr>` : "");
  return `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${dentro}</w:p>`;
};
const solo = (t: string, mas: Partial<Run> = {}): Run[] => [{ t, b: false, i: false, ...mas }];

// ---------- Recorded changes of the structure ----------
const ops = (rp = "") => rp.split(" ").filter(Boolean).map((x) => ({ op: x.slice(0, 3) as "ins" | "del", id: x.slice(4) }));
const cambiosDe = (rp: string | undefined, d: Docx) => (d.cambios ? ops(rp).map(({ op, id }) => `<w:${op} ${quien(d, id)}/>`).join("") : "");
const esTexto = (b?: Block) => !!b && !b.img && !b.filas && b.tag !== "hr" && b.tag !== "salto";
// The revision of a Shakes paragraph is about the break before it, and the one of a Word paragraph about the break after it. The first paragraph
// has no break before it: if all its text is new, or if all of it is deleted, its own mark says so.
function marcaDe(bs: Block[], k: number, d: Docx): string {
  if (!d.cambios) return "";
  const b = bs[k], ya = esTexto(bs[k + 1]) ? ops(bs[k + 1].rp) : [];
  const propias = esTexto(bs[k - 1]) ? [] : ops(b.rp).filter((x) => b.runs.length && b.runs.every((r) => r[x.op]) && !ya.some((y) => y.op === x.op));
  return cambiosDe([...ya, ...propias].map((x) => `${x.op}:${x.id}`).join(" "), d);
}
const comoPieza = (rp: string | undefined, r: Run): Run => { const o = ops(rp); return { ...r, ...Object.fromEntries(o.map((x) => [x.op, x.id])) }; };

// ---------- Blocks ----------
const dibujo = (rid: string, id: number, cx: number, cy: number, nombre: string, alt = "") =>
  `<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${nombre}"${alt ? ` descr="${xmlAttr(alt)}"` : ""}/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${nombre}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>`;

function tabla(filas: Fila[], rp: string | undefined, d: Docx): string {
  const { celdas, cols } = rejilla(filas), en = (fila: number, col: number) => celdas.find((c) => c.fila <= fila && fila < c.fila + c.rs && c.col <= col && col < c.col + c.cs);
  const borde = (n: string) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`;
  const celda = (bs: Block[] = [], cab: boolean) => (bs.length ? bs : [{ tag: "p", runs: [] }]).map((b) => p(null, '<w:spacing w:after="0"/>', runsXml(cab ? b.runs.map((r) => (r.cod || r.nota !== undefined ? r : { ...r, b: true })) : b.runs, d))).join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(borde).join("")}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${Math.floor(9000 / cols)}"/>`.repeat(cols)}</w:tblGrid>${filas.map((f, i) => {
    const trpr = (f.cab ? "<w:tblHeader/>" : "") + cambiosDe(rp, d);
    return `<w:tr>${trpr ? `<w:trPr>${trpr}</w:trPr>` : ""}${Array.from({ length: cols }, (_, c) => {
      const x = en(i, c); // a cell over more than one row has a piece in each one, and only the first piece has its text
      if (x && c > x.col) return "";
      return `<w:tc><w:tcPr><w:tcW w:w="${Math.floor(5000 / cols) * (x?.cs ?? 1)}" w:type="pct"/>${x && x.cs > 1 ? `<w:gridSpan w:val="${x.cs}"/>` : ""}${x && x.rs > 1 ? `<w:vMerge${x.fila === i ? ' w:val="restart"' : ""}/>` : ""}</w:tcPr>${celda(x?.fila === i ? x.bloques : undefined, f.cab)}</w:tc>`;
    }).join("")}</w:tr>`;
  }).join("")}</w:tbl>${p(null, "", "")}`;
}

const separador = (d: Docx, rp?: string) => p("ShakesSeparador", "", runXml(comoPieza(rp, solo(d.a?.separador.trim() || SEP)[0]), d), cambiosDe(rp, d));
function bloque(bs: Block[], k: number, d: Docx, nivel: number): string {
  const b = bs[k];
  if (b.tag === "hr") return separador(d, b.rp);
  if (b.tag === "salto") return p(null, "", '<w:r><w:br w:type="page"/></w:r>', cambiosDe(b.rp, d));
  if (b.filas) return b.filas.length ? tabla(b.filas, b.rp, d) : "";
  if (b.img) {
    if (!b.img.src.startsWith("data:image/jpeg;base64,")) return "";
    // shortcut: a full page picture has the width of the text here. Give it an anchor to the page if someone needs the bleed in Word.
    const n = d.imagenes.push(b.img), cx = Math.round(Math.min(d.ancho * (b.img.tam ? 1 : b.img.ancho / 100), (d.alto * b.img.w) / b.img.h)), o = ops(d.cambios ? b.rp : ""), x = `<w:r>${dibujo(`rIdImg${n}`, n + 1, cx, Math.round((cx * b.img.h) / b.img.w), `img${n + 1}.jpg`, b.img.alt)}</w:r>`;
    return p("ShakesImagen", b.img.pie ? "<w:keepNext/>" : "", o.reduce((s, { op, id }) => `<w:${op} ${quien(d, id)}>${s}</w:${op}>`, x), cambiosDe(b.rp, d)) + (b.img.pie ? p("Caption", "", runsXml(solo(b.img.pie), d)) : "");
  }
  const marca = marcaDe(bs, k, d), dentro = (runs = b.runs) => runsXml(runs, d), h = /^h(\d)$/.exec(b.tag);
  if (b.sp && SP[b.sp]) return p(null, SP[b.sp], dentro(), marca);
  if (h) return p(`Heading${Math.min(6, nivel + +h[1])}`, "", dentro(), marca);
  if (b.tag === "pre") return p("HTMLPreformatted", "", dentro(b.runs.map((r) => ({ ...r, cod: false }))), marca);
  if (b.lista) {
    const cita = b.cajas!.some((c) => c.tag === "blockquote"), n = Math.min(8, b.lista.nivel);
    if (b.tag !== "li") return p(`ListContinue${n ? Math.min(5, n + 1) : ""}`, "", dentro(), marca);
    const suya = b.cajas!.filter((c) => c.tag === "ol" || c.tag === "ul").pop()!;
    if (!d.listas.has(suya)) d.listas.set(suya, { id: d.listas.size + 1, nivel: n });
    return p(cita ? "Quote" : "ListParagraph", `<w:numPr><w:ilvl w:val="${n}"/><w:numId w:val="${d.listas.get(suya)!.id}"/></w:numPr>`, dentro(), marca);
  }
  if (b.tag === "blockquote") return p("Quote", "", dentro(), marca);
  if (b.ref) return p("Bibliography", "", dentro(), marca);
  // With a design, the first paragraph after a title or a cut has no indent. In a manuscript, all of them have it.
  const sigue = k > 0 && ["p", "li"].includes(bs[k - 1].tag);
  return p(d.a ? "BodyText" : null, d.a && !d.manuscrito && !d.poesia && !sigue ? '<w:ind w:firstLine="0"/>' : "", dentro(), marca);
}

const CORTE = "\u0001"; // a section of Word ends here. `xml` takes this character out of a text, thus it is only ours
// The name of a scene of a script does not go out: «* * *» is between two scenes.
function cuerpo(n: Node, d: Docx, i = 0): string {
  const nivel = Math.min(6, LV[n.kind] - d.base), bs = conTexto(n.kind) ? parseBlocks(d.cambios ? n.content : htmlFinal(n.content, true)) : [], antes = d.notas.length;
  // Comments: where each one starts and ends. One without its words in the text is on the title.
  const suyos = d.cambios ? d.comentarios.filter((c) => c.cap === n.id) : [], sueltos: number[] = [];
  if (suyos.length) {
    const runs = bs.flatMap((b) => [...b.runs, ...(b.filas ?? []).flatMap((f) => f.celdas.flatMap((c) => c.flatMap((x) => x.runs)))]);
    for (const c of suyos) {
      const id = ancla(c.id), numero = d.comentarios.indexOf(c), rs = runs.filter((r) => r.coms?.includes(id)), borde = (r: Run) => d.bordes.get(r) ?? d.bordes.set(r, { abren: [], cierran: [] }).get(r)!;
      if (rs.length) { borde(rs[0]).abren.push(numero); borde(rs[rs.length - 1]).cierran.push(numero); } else sueltos.push(numero);
    }
  }
  const titulo = () => {
    const m = d.marcas.push({ titulo: n.title, nivel });
    return p(`Heading${nivel}`, d.paginar && n.kind !== "book" ? "<w:pageBreakBefore/>" : "", `<w:bookmarkStart w:id="${100000 + m}" w:name="_Toc${m}"/>${sueltos.map(abreCom).join("")}${runsXml(solo(n.title), d)}${sueltos.map(cierraCom).join("")}<w:bookmarkEnd w:id="${100000 + m}"/>`);
  };
  const meta = [lineaMeta(n.meta), n.meta?.blurb].filter((x): x is string => !!x).map((t) => p("ShakesPreliminar", "", runsXml(solo(t, { i: true }), d))).join("");
  return (n.kind !== "scene" ? titulo() : (i > 0 ? separador(d) : "") + (sueltos.length ? p(null, "", sueltos.map(abreCom).join("") + sueltos.map(cierraCom).join("")) : "")) + meta + bs.map((_, k) => bloque(bs, k, d, nivel)).join("") + (d.seccionar && d.notas.length > antes ? CORTE : "") + n.children.map((c, j) => cuerpo(c, d, j)).join("");
}

// ---------- The pages before and after the text ----------
const campo = (codigo: string, valor: string) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${codigo} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${valor}<w:r><w:fldChar w:fldCharType="end"/></w:r>`;
const TAM: Record<string, string> = { titulo: '<w:sz w:val="56"/>', subtitulo: '<w:i/><w:sz w:val="32"/>', autor: '<w:sz w:val="32"/>', sello: "", cursiva: "<w:i/>", pequeno: '<w:sz w:val="18"/>' };
const linea = (s: string, como = "", props = "") => p("ShakesPreliminar", props, s ? `<w:r>${TAM[como] ? `<w:rPr>${TAM[como]}</w:rPr>` : ""}<w:t xml:space="preserve">${xml(s)}</w:t></w:r>` : "");

// The title of the book is on its title page, thus the text starts with the chapters.
function libro(book: Node, a: Ajustes, lang: string, d: Docx, conPortada: boolean): { antes: string; texto: string } {
  let hojas = conPortada ? 0 : -1; // the first page needs no break. After the cover, there is one.
  const salto = () => (++hojas > 0 ? "<w:pageBreakBefore/>" : ""), L = rotulos(lang, a.rotulos);
  let antes = preliminares(book, a, lang).map((x) =>
    x.lineas.map((l, k) => linea(l.s, l.como, (k ? "" : salto() + (x.id === "creditos" ? "" : '<w:spacing w:before="3600"/>')) + (x.id === "creditos" ? "" : CENTRO))).join("")).join("");
  const abrir = (titulo: string) => {
    const m = d.marcas.push({ titulo, nivel: d.cap });
    return p("ShakesPreliminar", `<w:keepNext/><w:pageBreakBefore/><w:spacing w:after="120"/><w:outlineLvl w:val="${d.cap - 1}"/>`, `<w:bookmarkStart w:id="${100000 + m}" w:name="_Toc${m}"/><w:r><w:rPr><w:b/><w:sz w:val="29"/></w:rPr><w:t xml:space="preserve">${xml(titulo)}</w:t></w:r><w:bookmarkEnd w:id="${100000 + m}"/>`);
  };
  let texto = book.children.map((c, j) => cuerpo(c, d, j)).join("") + finales(a, lang).map((f) =>
    abrir(f.titulo) + (f.terminos ? f.terminos.map(([t, x]) => p("ShakesPreliminar", "", runsXml([...solo(t, { b: true }), ...solo(`: ${x}`)], d))).join("") : f.parrafos.map((t) => linea(t)).join(""))).join("");
  if (d.entradas?.size) { // the index of names and subjects: a field, like the table of contents
    const claves = ordenarEntradas(d.entradas, lang), [ini, fin] = campo('INDEX \\e ", " \\c "1"', "\u0000").split("\u0000");
    texto += abrir(L.analitico) + claves.map((c, k) => p(`Index${Math.min(3, c.length)}`, "", (k ? "" : ini) + `<w:r><w:t xml:space="preserve">${xml(c[c.length - 1])}</w:t></w:r>` + (k === claves.length - 1 ? fin : ""))).join("");
  }
  if (a.indice && d.marcas.length) {
    // The index is a field: Word writes the pages when it opens the file (`updateFields`). Until then, it has the titles.
    const entradas = d.marcas.map(({ titulo, nivel }, k) => ({ nivel, x: `<w:hyperlink w:anchor="_Toc${k + 1}"><w:r><w:t xml:space="preserve">${xml(titulo)}</w:t></w:r></w:hyperlink>` }));
    const [ini, fin] = campo(`TOC \\o "1-${d.cap}" \\h \\z \\u`, "\u0000").split("\u0000");
    antes += linea(L.indice, "subtitulo", salto() + CENTRO) + entradas.map((e, k) => p(`TOC${e.nivel}`, "", (k ? "" : ini) + e.x + (k === entradas.length - 1 ? fin : ""))).join("");
  }
  return { antes, texto };
}

// ---------- Parts of the file ----------
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const tw = (mm: number) => Math.round((mm * 1440) / 25.4), CODIGO = '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>';

function estilos(d: Docx, guion: boolean): string {
  const { a } = d, fuente = guion || a?.fuente === "courier" ? "Courier New" : !a ? "Georgia" : a.fuente.startsWith("propia:") ? a.fuente.slice(7) : FUENTES.find(([id]) => id === a.fuente)?.[1] ?? "Georgia";
  const [despues, alto, regla] = guion ? [0, 240, "auto"] : !a ? [160, 320, "auto"] : d.manuscrito ? [0, 480, "auto"] : [d.poesia ? a.interlinea * 20 : 0, a.interlinea * 20, "exact"];
  const estilo = (id: string, nombre: string, ppr: string, rpr = "", mas = '<w:basedOn w:val="Normal"/>') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nombre}"/>${mas}${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}</w:style>`;
  const letra = (id: string, nombre: string, rpr: string) => `<w:style w:type="character" w:styleId="${id}"><w:name w:val="${nombre}"/><w:rPr>${rpr}</w:rPr></w:style>`;
  const libre = '<w:spacing w:line="240" w:lineRule="auto"/>', menor = Math.min(d.cap, ...d.marcas.map((m) => m.nivel)); // an exact line height cuts a picture and a big title
  return `${CAB}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${xmlAttr(fuente)}" w:hAnsi="${xmlAttr(fuente)}" w:cs="${xmlAttr(fuente)}"/><w:sz w:val="${a && !guion ? Math.round(a.cuerpo * 2) : 24}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="${Math.round(Number(despues))}" w:line="${Math.round(Number(alto))}" w:lineRule="${regla}"/></w:pPr></w:pPrDefault></w:docDefaults>`
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
    + [1, 2, 3, 4, 5, 6].map((l) => estilo(`Heading${l}`, `heading ${l}`, `<w:keepNext/><w:spacing w:before="${l < 3 ? 360 : 200}" w:after="120"${a ? ' w:line="240" w:lineRule="auto"' : ""}/><w:outlineLvl w:val="${l - 1}"/>`, `<w:b/><w:sz w:val="${Math.max(24, 44 - l * 5)}"/>`, '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>')).join("")
    + (a ? estilo("BodyText", "Body Text", `${d.poesia ? "" : `<w:ind w:firstLine="${Math.round(a.sangria * a.cuerpo * 20)}"/>`}${a.justificar && !d.poesia ? '<w:jc w:val="both"/>' : ""}`) : "")
    + estilo("Quote", "Quote", '<w:ind w:left="720"/>') + estilo("ListParagraph", "List Paragraph", "<w:contextualSpacing/>")
    + [1, 2, 3, 4, 5].map((l) => estilo(`ListContinue${l > 1 ? l : ""}`, `List Continue${l > 1 ? ` ${l}` : ""}`, `<w:ind w:left="${360 + l * 360}"/>`)).join("")
    + estilo("HTMLPreformatted", "HTML Preformatted", "", CODIGO) + estilo("Bibliography", "Bibliography", '<w:ind w:left="720" w:hanging="720"/>')
    + estilo("ShakesSeparador", "Shakes Separador", CENTRO) + estilo("ShakesImagen", "Shakes Imagen", libre + CENTRO) + estilo("ShakesPreliminar", "ShakesPreliminar", a ? libre : "")
    + estilo("Caption", "caption", libre + CENTRO, '<w:i/><w:sz w:val="20"/>') + [1, 2, 3].map((l) => estilo(`Index${l}`, `index ${l}`, `<w:spacing w:after="0"/><w:ind w:left="${l * 240}" w:hanging="240"/>`)).join("")
    + Array.from({ length: d.cap }, (_, k) => estilo(`TOC${k + 1}`, `toc ${k + 1}`, k + 1 > menor ? `<w:ind w:left="${(k + 1 - menor) * 240}"/>` : "")).join("")
    + (["footnote", "endnote"] as const).map((x) => estilo(x === "footnote" ? "FootnoteText" : "EndnoteText", `${x} text`, '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>', '<w:sz w:val="18"/>') + letra(x === "footnote" ? "FootnoteReference" : "EndnoteReference", `${x} reference`, '<w:vertAlign w:val="superscript"/>')).join("")
    + letra("HTMLCode", "HTML Code", CODIGO) + letra("Hyperlink", "Hyperlink", '<w:color w:val="0563C1"/><w:u w:val="single"/>') + letra("CommentReference", "annotation reference", '<w:sz w:val="16"/>') + "</w:styles>";
}

// A list of the text is a `num` of its own, thus its count starts where it must.
function numeracion(listas: Docx["listas"]): string {
  const niveles = (num: boolean) => Array.from({ length: 9 }, (_, l) => `<w:lvl w:ilvl="${l}"><w:start w:val="1"/><w:numFmt w:val="${num ? "decimal" : "bullet"}"/><w:lvlText w:val="${num ? `%${l + 1}.` : "•◦▪"[l % 3]}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${(l + 1) * 360 + 360}" w:hanging="360"/></w:pPr></w:lvl>`).join("");
  return `${CAB}<w:numbering ${W}>${[0, 1].map((n) => `<w:abstractNum w:abstractNumId="${n}"><w:multiLevelType w:val="hybridMultilevel"/>${niveles(!!n)}</w:abstractNum>`).join("")}${[...listas].map(([c, { id, nivel }]) =>
    `<w:num w:numId="${id}"><w:abstractNumId w:val="${c.tag === "ol" ? 1 : 0}"/><w:lvlOverride w:ilvl="${nivel}"><w:startOverride w:val="${c.n ?? 1}"/></w:lvlOverride></w:num>`).join("")}</w:numbering>`;
}

const nombreDe = (autor = "") => autor.trim().split(/\s+/).pop() ?? "";
// shortcut: the masters and the sections of the user are only in the PDF. Give each one a section of Word if someone needs them.
// The headers and the page numbers of the design. In a book, the pages of the left have the author, and the ones of the right have the title.
function adornos(d: Docx, a: Ajustes, titulo: string, autor: string): { partes: Record<string, string>; refs: string; pares: boolean } {
  const t = (s: string, i = true) => `<w:r>${i ? "<w:rPr><w:i/></w:rPr>" : ""}<w:t xml:space="preserve">${xml(s)}</w:t></w:r>`, pagina = campo("PAGE", t("2", false)), ancho = tw(a.ancho - a.int - a.ext);
  const parte = (que: "hdr" | "ftr", ppr: string, dentro: string) => `${CAB}<w:${que} ${W}>${p(null, ppr, dentro)}</w:${que}>`, partes: Record<string, string> = {};
  if (d.manuscrito) {
    partes["header1.xml"] = parte("hdr", '<w:jc w:val="right"/>', t([nombreDe(autor), titulo.toUpperCase().slice(0, 30)].filter(Boolean).join(" / ") + " / ", false) + pagina);
    return { partes, refs: '<w:headerReference w:type="default" r:id="rIdHeader1"/>', pares: false };
  }
  const arriba = a.folio === "arriba", par = a.cabecera === "autor-titulo" ? t(autor || titulo) : t(titulo), impar = a.cabecera === "autor-titulo" ? t(titulo) : campo(`STYLEREF ${d.cap}`, t(titulo));
  const con = a.cabecera !== "ninguna", tab = "<w:r><w:tab/></w:r>", tabs = `<w:tabs><w:tab w:val="center" w:pos="${Math.round(ancho / 2)}"/><w:tab w:val="right" w:pos="${ancho}"/></w:tabs>`;
  let refs = "";
  if (con || arriba) {
    partes["header1.xml"] = parte("hdr", tabs, tab + (con ? impar : "") + (arriba ? tab + pagina : ""));
    partes["header2.xml"] = parte("hdr", tabs, (arriba ? pagina : "") + tab + (con ? par : ""));
    refs += '<w:headerReference w:type="default" r:id="rIdHeader1"/><w:headerReference w:type="even" r:id="rIdHeader2"/>';
  }
  if (a.folio === "abajo") { partes["footer1.xml"] = parte("ftr", CENTRO, pagina); refs += '<w:footerReference w:type="default" r:id="rIdFooter1"/><w:footerReference w:type="even" r:id="rIdFooter1"/>'; }
  return { partes, refs, pares: !!refs };
}

function notasXml(d: Docx): string {
  const { nota } = d, estilo = nota === "footnote" ? "Footnote" : "Endnote";
  const raya = (tipo: string, id: number) => `<w:${nota} w:type="${tipo}" w:id="${id}"><w:p><w:r><w:${tipo}/></w:r></w:p></w:${nota}>`;
  return `${CAB}<w:${nota}s ${W}>${raya("separator", -1)}${raya("continuationSeparator", 0)}${d.notas.map((t, i) => `<w:${nota} w:id="${i + 1}">${p(`${estilo}Text`, "", `<w:r><w:rPr><w:rStyle w:val="${estilo}Reference"/></w:rPr><w:${nota}Ref/></w:r><w:r><w:t xml:space="preserve"> </w:t></w:r>${trozosNota(t).map((x) => `<w:r>${x.i ? "<w:rPr><w:i/></w:rPr>" : ""}<w:t xml:space="preserve">${xml(x.t).replace(/\n/g, '</w:t><w:br/><w:t xml:space="preserve">')}</w:t></w:r>`).join("")}`)}</w:${nota}>`).join("")}</w:${nota}s>`;
}
const comentariosXml = (d: Docx) => `${CAB}<w:comments ${W}>${d.comentarios.map((c, n) => {
  const fecha = c.fecha && !Number.isNaN(Date.parse(c.fecha)) ? ` w:date="${new Date(c.fecha).toISOString().slice(0, 19)}Z"` : "", autor = c.autor || d.autor;
  return `<w:comment w:id="${n}" w:author="${xmlAttr(autor)}"${fecha} w:initials="${xmlAttr(autor.split(/\s+/).map((x) => x[0] ?? "").join("").slice(0, 3))}">${c.texto.split("\n").map((l) => p(null, "", runsXml(solo(l), d))).join("")}</w:comment>`;
}).join("")}</w:comments>`;

// `papel`: the paper of a script or of a file without a design, Letter in the USA and A4 in the other countries. `ajustes` (the ones of the
// PDF) also give the pages before and after the text.
export function toDocxFiles(book: Node, papel: Papel = "letter", ajustes?: Ajustes, lang = "es", { diseno = false, revisiones }: OpcionesDocx = {}): Record<string, string | Uint8Array> {
  const cover = coverOf(book), guion = book.kind === "script", autor = book.meta?.author?.trim() ?? "";
  const a = diseno && !guion ? ajustes : undefined, conPreliminares = !!ajustes && !guion && esObra(book.kind) && book.children.length > 0, base = LV[book.kind] - 1;
  const d: Docx = {
    base, cap: Math.min(6, LV.chapter - base), a, manuscrito: a?.cabecera === "manuscrito", poesia: book.meta?.formato === "poetry", paginar: conPreliminares,
    ancho: a ? Math.round((a.ancho - a.int - a.ext) * 36000) : 6 * 914400, alto: a ? Math.round((a.alto - a.sup - a.inf) * 36000 * 0.9) : 8 * 914400,
    entradas: conPreliminares && ajustes!.analitico ? new Set() : null, seccionar: conPreliminares && ajustes!.notas === "capitulo",
    notas: [], nota: ajustes && ajustes.notas !== "pie" ? "endnote" : "footnote", imagenes: [], enlaces: [], listas: new Map(), marcas: [],
    autor: autor || "Shakes", ids: 0, bordes: new Map(), comentarios: [],
    ...(revisiones ? { cambios: new Map(revisiones.cambios.map((c) => [c.id, c])) } : {}),
  };
  const nodos = new Set<string>(); (function ir(n: Node) { nodos.add(n.id); n.children.forEach(ir); })(book);
  if (revisiones) d.comentarios = revisiones.comentarios.filter((c) => !c.hecho && nodos.has(c.cap));

  const salto = p("ShakesPreliminar", "", '<w:r><w:br w:type="page"/></w:r>'), L = rotulos(lang, ajustes?.rotulos), texto = (s: string, antes: number) => p("ShakesPreliminar", `<w:spacing w:before="${antes}"/>${CENTRO}`, `<w:r><w:t xml:space="preserve">${xml(s)}</w:t></w:r>`);
  const s = cover ? Math.min(1, 420 / cover.w, 560 / cover.h, d.ancho / 9525 / cover.w) : 1, foto = cover ? p("ShakesPreliminar", CENTRO, `<w:r>${dibujo("rIdCover", 1, Math.round(cover.w * s * 9525), Math.round(cover.h * s * 9525), "Portada", `${L.cubierta}: ${book.title}`)}</w:r>`) : "";
  let antes = foto && !conPreliminares ? foto + salto : foto, cuerpoXml: string;
  if (guion) { antes += texto(book.title.toUpperCase(), 4320) + (autor ? texto(autor, 240) : "") + salto; cuerpoXml = book.children.map((c, j) => cuerpo(c, d, j)).join(""); }
  else if (conPreliminares) { const x = libro(book, ajustes!, lang, d, !!cover); antes += x.antes; cuerpoXml = x.texto; }
  else cuerpoXml = cuerpo(book, d);

  const partes: Record<string, string> = {};
  let seccion = "", seguida = '<w:sectPr><w:type w:val="continuous"/></w:sectPr>', pares = false;
  if (guion) {
    const [pw, ph] = papel === "A4" ? [11906, 16838] : [12240, 15840];
    partes["header1.xml"] = `${CAB}<w:hdr ${W}>${p(null, '<w:jc w:val="right"/>', `${campo("PAGE", "<w:r><w:t>2</w:t></w:r>")}<w:r><w:t>.</w:t></w:r>`)}</w:hdr>`;
    seccion = `<w:sectPr><w:headerReference w:type="default" r:id="rIdHeader1"/><w:pgSz w:w="${pw}" w:h="${ph}"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="2160" w:header="720" w:footer="720" w:gutter="0"/><w:titlePg/></w:sectPr>`;
  } else if (a) {
    const x = adornos(d, a, book.title, autor), hoja = `<w:pgSz w:w="${tw(a.ancho)}" w:h="${tw(a.alto)}"/><w:pgMar w:top="${tw(a.sup)}" w:right="${tw(a.ext)}" w:bottom="${tw(a.inf)}" w:left="${tw(a.int)}" w:header="${tw(a.sup * 0.5)}" w:footer="${tw(a.inf * 0.4)}" w:gutter="0"/>`;
    Object.assign(partes, x.partes);
    pares = x.pares;
    // The pages before the text are a section of their own, without headers. The page 1 is the first one of the text.
    if (antes) antes += p("ShakesPreliminar", `<w:sectPr>${hoja}</w:sectPr>`, "");
    seccion = `<w:sectPr>${x.refs}<w:type w:val="${antes && a.capitulo === "impar" ? "oddPage" : "nextPage"}"/>${hoja}<w:pgNumType w:start="1"/></w:sectPr>`;
    // The next sections have the headers of the first one. A title starts its page, thus the section does not.
    seguida = `<w:sectPr><w:type w:val="continuous"/>${hoja}</w:sectPr>`;
  }
  const trozos = cuerpoXml.split(CORTE); // each piece but the last one ends its section
  if (trozos.length > 1) {
    const suya = (k: number) => (k ? seguida : seccion || seguida);
    cuerpoXml = trozos.map((x, k) => (k < trozos.length - 1 ? x + p("ShakesPreliminar", suya(k), "") : x)).join("");
    seccion = seguida;
  }
  if (d.notas.length) partes[`${d.nota}s.xml`] = notasXml(d);
  if (d.listas.size) partes["numbering.xml"] = numeracion(d.listas);
  if (d.comentarios.length) partes["comments.xml"] = comentariosXml(d);
  partes["styles.xml"] = estilos(d, guion);
  partes["settings.xml"] = `${CAB}<w:settings ${W}>${a && !d.manuscrito && a.int !== a.ext ? "<w:mirrorMargins/>" : ""}${a?.guiones ? "<w:autoHyphenation/>" : ""}${pares ? "<w:evenAndOddHeaders/>" : ""}${conPreliminares && ajustes!.indice && d.marcas.length || d.entradas?.size ? '<w:updateFields w:val="true"/>' : ""}${d.nota === "endnote" && d.notas.length ? `<w:endnotePr>${d.seccionar ? '<w:pos w:val="sectEnd"/>' : ""}<w:numFmt w:val="decimal"/><w:endnote w:id="-1"/><w:endnote w:id="0"/></w:endnotePr>` : ""}<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;

  const tipo = (n: string) => n.replace(/\d*\.xml$/, ""), id = (n: string) => `rId${n[0].toUpperCase()}${n.slice(1, -4)}`, OFICINA = "application/vnd.openxmlformats-officedocument", PAQUETE = "application/vnd.openxmlformats-package";
  const imagen = new Set([...(cover ? [cover.ext] : []), ...(d.imagenes.length ? ["jpg" as const] : [])] as Cover["ext"][]);
  const relaciones = (xs: string[]) => `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${xs.join("")}</Relationships>`, rel = (rid: string, clase: string, a: string, mas = "") => `<Relationship Id="${rid}" Type="${clase}" Target="${a}"${mas}/>`;
  const materia = etiqueta(guion ? "script" : book.kind), propiedad = (n: string, v?: string) => (v?.trim() ? `<dc:${n}>${xml(v.trim())}</dc:${n}>` : "");
  return {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="${PAQUETE}.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...imagen].map((e) => `<Default Extension="${e}" ContentType="image/${e === "png" ? "png" : "jpeg"}"/>`).join("")}<Override PartName="/word/document.xml" ContentType="${OFICINA}.wordprocessingml.document.main+xml"/>${Object.keys(partes).map((n) => `<Override PartName="/word/${n}" ContentType="${OFICINA}.wordprocessingml.${tipo(n)}+xml"/>`).join("")}<Override PartName="/docProps/core.xml" ContentType="${PAQUETE}.core-properties+xml"/><Override PartName="/docProps/custom.xml" ContentType="${OFICINA}.custom-properties+xml"/></Types>`,
    "_rels/.rels": relaciones([rel("rId1", `${R}/officeDocument`, "word/document.xml"), rel("rId2", "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"), rel("rId3", `${R}/custom-properties`, "docProps/custom.xml")]),
    "docProps/core.xml": `${CAB}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">${propiedad("title", book.title)}${propiedad("subject", materia)}${propiedad("creator", autor)}${propiedad("description", book.meta?.blurb)}${propiedad("identifier", ajustes?.isbn || book.meta?.isbn ? `ISBN ${ajustes?.isbn || book.meta?.isbn}` : "")}${book.meta?.materias?.trim() ? `<cp:keywords>${xml(book.meta.materias.trim())}</cp:keywords>` : ""}${propiedad("language", lang)}</cp:coreProperties>`,
    // The level of the title of a chapter. The import reads it, thus a title in the text does not become a chapter (EXP-08).
    "docProps/custom.xml": `${CAB}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="ShakesCapitulo"><vt:i4>${d.cap}</vt:i4></property></Properties>`,
    "word/_rels/document.xml.rels": relaciones([...Object.keys(partes).map((n) => rel(id(n), `${R}/${tipo(n)}`, n)), ...(cover ? [rel("rIdCover", `${R}/image`, `media/portada.${cover.ext}`)] : []), ...d.imagenes.map((_, i) => rel(`rIdImg${i + 1}`, `${R}/image`, `media/img${i + 1}.jpg`)), ...d.enlaces.map((u, i) => rel(`rIdEnlace${i + 1}`, `${R}/hyperlink`, xmlAttr(u), ' TargetMode="External"'))]),
    "word/document.xml": `${CAB}<w:document ${W} xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:r="${R}"><w:body>${antes}${cuerpoXml}${seccion}</w:body></w:document>`,
    ...Object.fromEntries(Object.entries(partes).map(([n, x]) => [`word/${n}`, x])),
    ...Object.fromEntries(d.imagenes.map((m, i) => [`word/media/img${i + 1}.jpg`, bytesDe(m.src)])),
    ...(cover ? { [`word/media/portada.${cover.ext}`]: cover.data } : {}),
  };
}
