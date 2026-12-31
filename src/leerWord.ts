// Reads a Word file (EXP-04): its formats, links, lists and notes, its recorded changes and its comments (REV-04). The text keeps the changes
// as marks: who calls this decides to keep, to accept or to reject them. `word.ts` writes the same names. Test: node src/word.test.ts
import { ancla } from "./anclas.ts";
import { esEnlace } from "./enlaces.ts";
import type { Bloque } from "./importar.ts";
import { envolver, xmlAttr, type Caja } from "./leerHtml.ts";
import { esc, dec as entidades, tabla } from "./leerMarkdown.ts";
import { hondo } from "./limites.ts";
import type { Cambio } from "./registro.ts";

// The parts of the file, as text. Without them the text comes in with less detail. capitulo: the level of the titles of a chapter, in a file of Shakes.
export interface PartesDocx {
  notas?: string; finales?: string; estilos?: string; numeracion?: string; relaciones?: string; comentarios?: string; hilos?: string; capitulo?: number;
  imagen?: (ruta: string) => string | undefined; // «media/x.jpeg» -> data URL
}
// cita: the text of the comment. If it is empty, the comment is on the chapter.
export interface ComentarioDocx { id: string; autor: string; texto: string; cita: string; capitulo: string; fecha: string; hecho?: boolean }
export interface Word { bloques: Bloque[]; cambios: Cambio[]; comentarios: ComentarioDocx[]; filas: number } // filas: changes of a table that Shakes does not record

const dec = (s: string) => (s.includes("&") ? entidades(s.replace(/&#(x?)([\da-f]+);/gi, (m, x, n) => { const c = parseInt(n, x ? 16 : 10); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : m; })) : s);
const val = (xml: string, etiqueta: string, atributo = "val") => new RegExp(`<w:${etiqueta}\\b[^>]*\\bw:${atributo}="([^"]*)"`).exec(xml)?.[1];
const at = (attrs: string, n: string) => dec(new RegExp(`(?:^|\\s)${n}="([^"]*)"`).exec(attrs)?.[1] ?? "");
const puesto = (rpr: string, e: string) => new RegExp(`<w:${e}(?:\\s*/>| w:val="(?!0|false|off|none)[^"]*"[^>]*>)`).test(rpr);
const textos = (xml: string) => dec([...xml.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:(tab|noBreakHyphen)\s*\/>/g)].map((x) => x[1] ?? (x[2] === "tab" ? " " : "-")).join(""));
// The notes by their number, without the separators. Each paragraph is a line.
const notasDe = (xml = "", que: string) => new Map([...xml.matchAll(new RegExp(`<w:${que}\\b(?![^>]*w:type=)[^>]*w:id="(-?\\d+)"[^>]*>([\\s\\S]*?)</w:${que}>`, "g"))].map((m) => [m[1], m[2].split(/<w:br\s*\/>|<\/w:p>/).map((x) => textos(x).trim()).join("\n").trim()]));

// Word changes the id of a style with the language («Ttulo1», «berschrift1»), but not its internal name («heading 1»).
interface Estilo { nombre: string; titulo?: number; num?: string; nivel: number }
function estilosDe(xml = ""): Map<string, Estilo> {
  const out = new Map<string, Estilo>();
  for (const [, id, dentro] of xml.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
    const nombre = dec(val(dentro, "name") ?? ""), h = /^(?:heading (\d)|(title))$/i.exec(nombre), num = val(dentro, "numId");
    out.set(id, { nombre, nivel: Number(val(dentro, "ilvl") ?? Number(/^List (?:Bullet|Number) (\d)$/i.exec(nombre)?.[1] ?? 1) - 1), ...(h ? { titulo: h[2] ? 0 : Number(h[1]) } : {}), ...(num ? { num } : {}) });
  }
  return out;
}
function estiloDe(id: string, estilos: Map<string, Estilo>): Estilo {
  const e = estilos.get(id), h = /^(?:Heading|Ttulo|Título|(Title))(\d?)$/i.exec(id);
  if (e?.titulo !== undefined) return e;
  if (h) return { nivel: 0, ...e, nombre: e?.nombre ?? id, titulo: h[2] ? Number(h[2]) : /^heading$/i.test(id) ? 1 : 0 };
  return e ?? { nombre: id, nivel: 0 };
}

interface Numero { base: string; inicios: Map<number, number>; niveles: Map<number, { ordenada: boolean; inicio: number }> }
function numerosDe(xml = ""): Map<string, Numero> {
  const abstractos = new Map([...xml.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)].map((m) => [m[1], new Map([...m[2].matchAll(/<w:lvl\b[^>]*w:ilvl="(\d)"[^>]*>([\s\S]*?)<\/w:lvl>/g)].map((n) => [Number(n[1]), { ordenada: !/^(?:bullet|none)$/.test(val(n[2], "numFmt") ?? "bullet"), inicio: Number(val(n[2], "start") ?? 1) }]))]));
  return new Map([...xml.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>([\s\S]*?)<\/w:num>/g)].map((m) => {
    const base = val(m[2], "abstractNumId") ?? "";
    return [m[1], { base, niveles: abstractos.get(base) ?? new Map(), inicios: new Map([...m[2].matchAll(/<w:lvlOverride\b[^>]*w:ilvl="(\d)"[^>]*>([\s\S]*?)<\/w:lvlOverride>/g)].flatMap((o) => { const n = val(o[2], "startOverride"); return n ? [[Number(o[1]), Number(n)] as [number, number]] : []; })) }];
  }));
}

type Op = "ins" | "del";
interface Formato { b: boolean; i: boolean; u: boolean; s: boolean; cod: boolean; enlace: boolean }
interface Leido { f: Formato; antes?: string[]; attrs?: string } // antes, attrs: the formats before a recorded change, and who made it
interface Trozo extends Formato { t: string; nota?: string; href?: string; ins?: string; del?: string; formato?: string; coms: string[] }
interface Parrafo { salto?: boolean; ppr: string; trozos: Trozo[]; fotos: Pieza[]; coms: string[] }
interface Pieza { tag: string; html: string; t: string; rp: string[]; cajas?: Caja[]; todo?: Op[]; h?: Bloque } // todo: the operations that all the text has
const OPS: Record<string, Op> = { ins: "ins", moveTo: "ins", del: "del", moveFrom: "del" }; // a movement is a deletion and an insertion

// Word writes a cell over three rows as three cells: the last two only say that they are part of the first one.
interface Una { html: string; cs: number; sigue: boolean } // cs: the columns that a cell covers. sigue: it is a piece of the cell above it
function unir(filas: { cab: boolean; celdas: Una[] }[]) {
  const arriba: { html: string; cs: number; rs: number }[] = [];
  return filas.map((f) => {
    let col = 0;
    return { cab: f.cab, celdas: f.celdas.flatMap(({ html, cs, sigue }) => {
      const en = col, madre = arriba[en];
      col += cs;
      if (sigue && madre) { madre.rs++; return []; }
      const x = { html, cs, rs: 1 };
      for (let c = en; c < col; c++) arriba[c] = x;
      return [x];
    }) };
  }).filter((f) => f.celdas.length);
}

const htmlDe = (trozos: Trozo[]): string => {
  const juntos: Trozo[] = [], clave = (x: Trozo) => JSON.stringify([x.b, x.i, x.u, x.s, x.cod, x.href, x.ins, x.del, x.formato, x.coms]);
  for (const x of trozos) { const u = juntos[juntos.length - 1]; if (u && u.nota === undefined && x.nota === undefined && clave(u) === clave(x)) u.t += x.t; else juntos.push({ ...x }); }
  return juntos.map((x) => {
    let s = x.nota !== undefined ? `<span data-pie="${encodeURIComponent(x.nota)}"></span>` : esc(x.t).replace(/\n/g, "<br>");
    const en = (si: unknown, abre: string, cierra: string) => { if (si) s = `<${abre}>${s}</${cierra}>`; };
    if (x.cod) en(true, "code", "code"); else { en(x.s, "s", "s"); en(x.u, "u", "u"); en(x.i, "em", "em"); en(x.b, "strong", "strong"); }
    en(x.href, `a href="${xmlAttr(x.href ?? "")}"`, "a");
    en(x.formato, `span data-rf="${x.formato}"`, "span");
    en(x.ins, `ins data-r="${x.ins}"`, "ins");
    en(x.del, `del data-r="${x.del}"`, "del");
    for (const c of x.coms) en(true, `span data-c="${c}"`, "span");
    return s;
  }).join("");
};

const SOBRA = /<mc:Fallback>[\s\S]*?<\/mc:Fallback>|<w:(pPrChange|tblPrChange|tblPrExChange|trPrChange|tcPrChange|sectPrChange|tblGridChange)\b[\s\S]*?<\/w:\1>/g;
const ETIQUETA = /<(\/?)(\w+:\w+)((?:"[^"]*"|[^">])*?)(\/?)>/g;
const ENTERAS = new Set(["w:pPr", "w:rPr", "w:trPr", "w:tblPr", "w:sdtPr", "w:sectPr", "w:drawing", "w:t", "w:delText", "w:instrText"]); // read as one piece

export function leerWord(entrada: string, partes: PartesDocx = {}): Word {
  const xml = entrada.replace(SOBRA, ""), estilos = estilosDe(partes.estilos), numeros = numerosDe(partes.numeracion), pies = notasDe(partes.notas, "footnote"), finales = notasDe(partes.finales, "endnote");
  const rutas = new Map([...(partes.relaciones ?? "").matchAll(/<Relationship\b([^>]*)>/g)].map((m) => [at(m[1], "Id"), at(m[1], "Target")]));
  const hoja = xml.match(/<w:sectPr[ >][\s\S]*?<\/w:sectPr>/g)?.pop() ?? "", ancho = (Number(val(hoja, "pgSz", "w") ?? 0) - Number(val(hoja, "pgMar", "left") ?? 0) - Number(val(hoja, "pgMar", "right") ?? 0)) * 635;
  const cambios: Cambio[] = [], piezas: Pieza[] = [];
  let filas = 0;

  // Word needs an author. A file of Shakes has «Shakes» where the user gave no name.
  const quien = (attrs: string) => { const a = at(attrs, "w:author"); return partes.capitulo && a === "Shakes" ? "" : a; };

  // ---------- Recorded changes: the pieces together of the same author and date are one change ----------
  const ultimos: Partial<Record<Op | "formato", { clave: string; id: string } | null>> = {}, usados = new Set<string>();
  const cambio = (op: Op | "formato", attrs: string, parrafo = false, antes?: string[]): string => {
    const autor = quien(attrs), dicha = at(attrs, "w:date"), fecha = Number.isNaN(Date.parse(dicha)) ? "" : new Date(dicha).toISOString(), clave = JSON.stringify([autor, fecha, antes]), u = ultimos[op];
    if (u?.clave === clave) { const c = cambios.find((x) => x.id === u.id)!; if (!parrafo && c.tipo === "parrafo") c.tipo = op; return u.id; }
    let id = "";
    do id = crypto.randomUUID().slice(0, 8); while (usados.has(id));
    usados.add(id);
    cambios.push({ id, tipo: parrafo ? "parrafo" : op, autor, fecha, ...(antes ? { antes } : {}) });
    ultimos[op] = { clave, id };
    return id;
  };

  // ---------- Comments ----------
  const terminados = new Set([...(partes.hilos ?? "").matchAll(/<w15:commentEx\b([^>]*)>/g)].filter((m) => at(m[1], "w15:done") === "1").map((m) => at(m[1], "w15:paraId")));
  const comentarios = new Map([...(partes.comentarios ?? "").matchAll(/<w:comment\b([^>]*)>([\s\S]*?)<\/w:comment>/g)].map((m): [string, ComentarioDocx & { parrafo?: Parrafo }] => {
    const fecha = at(m[1], "w:date"), ps = [...m[2].matchAll(/<w:p\b([^>]*)>/g)], texto = m[2].split("</w:p>").map(textos).join("\n").trim();
    return [at(m[1], "w:id"), { id: ancla(crypto.randomUUID()), autor: quien(m[1]), texto, cita: "", capitulo: "", fecha: Number.isNaN(Date.parse(fecha)) ? "" : new Date(fecha).toISOString(), ...(ps.some((p) => terminados.has(at(p[1], "w14:paraId"))) ? { hecho: true } : {}) }];
  }));
  const abiertos = new Set<string>(), dichos: ComentarioDocx[] = [];
  const empieza = (c: ComentarioDocx) => { if (!dichos.includes(c)) { c.capitulo = capitulo; dichos.push(c); } };

  // ---------- Paragraphs ----------
  let capitulo = "", pendientes: string[] = [], ultimo: Pieza | null = null; // pendientes: the revision of the break after the last paragraph
  let cita: Caja | undefined, lista: { nivel: number; clave: string; lista: Caja; li: Caja }[] = [], tablaEn = 0, celda: Pieza[] | null = null;
  const cuentas = new Map<string, number[]>(), empezados = new Set<string>();
  // A break of Shakes is before its paragraph, and a break of Word is after it. Thus the next paragraph gets it. If there is no next one, a paragraph with all its text in the change keeps it.
  const asentar = () => { for (const x of pendientes) if (ultimo?.todo?.includes(x.slice(0, 3) as Op) && !ultimo.rp.some((y) => y.startsWith(x.slice(0, 4)))) ultimo.rp.push(x); pendientes = []; ultimo = null; };
  const meter = (p: Pieza) => { (celda ?? piezas).push(p); };
  const texto = (p: Pieza, marcas: string[]) => { p.rp = pendientes; meter(p); pendientes = marcas; ultimo = p; };
  const suelta = () => { lista = []; cita = undefined; };

  const numero = (num: string, l: number): Caja[] => {
    const n = numeros.get(num), nivel = n?.niveles.get(l), base = n?.base ?? num, clave = n?.inicios.size ? num : `a${base}`, cuenta = cuentas.get(base) ?? cuentas.set(base, []).get(base)!, propio = n?.inicios.get(l);
    if (propio !== undefined && !empezados.has(`${num}.${l}`)) { empezados.add(`${num}.${l}`); cuenta[l] = propio - 1; }
    cuenta.length = l + 1;
    cuenta[l] = (cuenta[l] ?? (nivel?.inicio ?? 1) - 1) + 1;
    while (lista.length && lista[lista.length - 1].nivel > l) lista.pop();
    const u = lista[lista.length - 1];
    if (u?.nivel === l && u.clave === clave) u.li = { tag: "li" };
    else {
      if (u?.nivel === l) lista.pop();
      lista.push({ nivel: l, clave, lista: nivel?.ordenada ? { tag: "ol", n: cuenta[l] } : { tag: "ul" }, li: { tag: "li" } });
    }
    return dentroDe();
  };
  const dentroDe = (): Caja[] => [...(cita ? [cita] : []), ...lista.flatMap((x) => [x.lista, x.li])];

  const cerrarParrafo = (q: Parrafo) => {
    const ppr = q.ppr.replace(/<w:rPrChange\b[\s\S]*?<\/w:rPrChange>/g, ""), id = dec(val(ppr, "pStyle") ?? ""), e = estiloDe(id, estilos), { nombre } = e;
    if (/^(?:toc \d|toc heading|index \d|index heading|ShakesPreliminar)$/i.test(nombre)) { asentar(); return; } // the index and the pages before the text are not chapters
    const foto = !celda && !ppr.includes("<w:numPr>") && /^caption$/i.test(nombre) ? piezas[piezas.length - 1] : undefined, leyenda = foto?.tag === "img" && !foto.html.includes("data-leyenda") ? q.trozos.map((x) => (x.del ? "" : x.t)).join("").replace(/\s+/g, " ").trim() : "";
    if (leyenda) { foto!.html = foto!.html.replace(/>$/, ` data-leyenda="${xmlAttr(leyenda)}">`); asentar(); return; } // the caption of a picture (MAQ-05)
    if (q.salto && !celda && !q.trozos.some((x) => x.t.trim() || x.nota !== undefined) && !q.fotos.length) { asentar(); suelta(); piezas.push({ tag: "salto", html: "", t: "", rp: [] }); return; }
    const marcas = [...(/<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(ppr)?.[1] ?? "").matchAll(/<w:(ins|del|moveTo|moveFrom)\b([^>]*)>/g)].map((m) => `${OPS[m[1]]}:${cambio(OPS[m[1]], m[2], true)}`);
    for (const op of ["ins", "del"] as const) if (!marcas.some((x) => x.startsWith(op))) ultimos[op] = null;
    const plano = (sin: Op) => q.trozos.filter((x) => !x[sin]).map((x) => x.t).join("").replace(/\s*\n\s*/g, " ").trim(), t = plano("del"), hay = q.trozos.some((x) => x.t.trim() || x.nota !== undefined);
    const todo = (["ins", "del"] as const).filter((op) => q.trozos.length && q.trozos.every((x) => x[op]));
    if (celda) { texto({ tag: "p", html: htmlDe(q.trozos).trim(), t, rp: [], todo }, marcas); celda.push(...q.fotos); return; }
    const sub = e.titulo !== undefined && partes.capitulo ? e.titulo - partes.capitulo : 0;
    if (e.titulo !== undefined && sub <= 0 && hay) {
      asentar(); suelta();
      const original = plano("ins"), html = htmlDe(q.trozos.filter((x) => !x.del).map(({ ins: _, formato: __, ...x }) => ({ ...x, coms: [] }))).trim(), coms = [...new Set([...q.coms, ...q.trozos.flatMap((x) => x.coms)])];
      if (t) capitulo = t;
      for (const c of dichos) if (coms.includes(c.id)) c.capitulo = capitulo; // a comment on a title is of that chapter
      piezas.push({ tag: "h", html: "", t, rp: [], h: { h: true, n: e.titulo, t, ...(html !== esc(t) ? { html } : {}), ...(original !== t ? { original } : {}), ...(coms.length ? { coms } : {}) } });
    } else if (/^Shakes Separador$/i.test(nombre) || /^(?:\*\s*){3}$/.test(t || plano("ins"))) {
      asentar(); suelta();
      const rp = [...new Set(["ins", "del"].flatMap((op) => { const x = q.trozos[0]?.[op as Op]; return x && todo.includes(op as Op) ? [`${op}:${x}`] : []; }))];
      piezas.push({ tag: "hr", html: "", t: "* * *", rp });
    } else if (hay) {
      const num = /<w:numPr>([\s\S]*?)<\/w:numPr>/.exec(ppr)?.[1], suyo = (num && val(num, "numId")) ?? e.num, sigue = /^List Continue(?: (\d))?$/i.exec(nombre), pre = /^HTML Preformatted$/i.test(nombre);
      const enCita = /^(?:Intense )?Quote$|^Block Text$/i.test(nombre) || /^(?:Intense)?Quote$|^Cita/i.test(id), vineta = !suyo && q.trozos[0]?.t.startsWith("• "); // Shakes 2.x wrote its lists like this
      const n = Number(sigue?.[1] ?? 1) - 1, continua = !!sigue && lista.some((x) => x.nivel <= n);
      if (!continua && enCita !== !!cita) { suelta(); if (enCita) cita = { tag: "blockquote" }; }
      let cajas: Caja[];
      if (vineta) { q.trozos[0].t = q.trozos[0].t.slice(2); cajas = numero("•", 0); }
      else if (suyo && suyo !== "0") cajas = numero(suyo, Math.min(8, Number((num && val(num, "ilvl")) ?? e.nivel)));
      else { if (continua) while (lista[lista.length - 1].nivel > n) lista.pop(); else lista = []; cajas = dentroDe(); }
      const antes = piezas[piezas.length - 1];
      if (pre) {
        const codigo = q.trozos.filter((x) => !x.del).map((x) => x.t).join("");
        if (antes?.tag === "pre" && ultimo === antes && !pendientes.length) antes.html += `\n${esc(codigo)}`; else texto({ tag: "pre", html: esc(codigo), t: codigo, rp: [], cajas, todo }, marcas);
      } else texto({ tag: sub > 0 ? `h${Math.min(6, sub)}` : "p", html: htmlDe(q.trozos).trim(), t: vineta ? t.slice(2) : t, rp: [], cajas, todo }, marcas);
    } else { pendientes = [...new Set([...pendientes, ...marcas])]; if (!q.fotos.length) lista = []; }
    if (q.fotos.length) { asentar(); suelta(); piezas.push(...q.fotos); }
    if (q.coms.length && e.titulo === undefined) piezas.push({ tag: "com", html: "", t: "", rp: [], h: { h: false, t: "", bloque: "", coms: q.coms } });
  };

  // ---------- The file, from the start to the end ----------
  const pila: Parrafo[] = [], revisiones: { op: Op; attrs: string }[] = [], enlaces: (string | undefined)[] = [], campos: { instr: string; href?: string; lista: boolean }[] = [];
  let par: Parrafo | undefined, actual: Leido | null = null, tc = { cs: 1, sigue: false }, tr = { cab: false, celdas: [] as Una[], ops: [] as { op: Op; attrs: string }[] }, trs: (typeof tr)[] = [];
  const NADA: Formato = { b: false, i: false, u: false, s: false, cod: false, enlace: false }, leidos = new Map<string, Leido>();
  const formato = (r: string): Formato => {
    const nombre = estilos.get(dec(val(r, "rStyle") ?? ""))?.nombre ?? val(r, "rStyle") ?? "";
    return { b: puesto(r, "b") || /^strong$/i.test(nombre), i: puesto(r, "i") || /^emphasis$/i.test(nombre), u: puesto(r, "u"), s: puesto(r, "strike") || puesto(r, "dstrike"), cod: /^HTML ?Code$/i.test(nombre), enlace: /^Hyperlink$/i.test(nombre) };
  };
  const leerFormato = (rpr: string) => {
    let x = leidos.get(rpr);
    if (!x) {
      const c = /<w:rPrChange\b([^>]*)>([\s\S]*?)<\/w:rPrChange>/.exec(rpr), viejo = c && formato(c[2]);
      x = { f: formato(c ? rpr.replace(c[0], "") : rpr), ...(viejo ? { attrs: c[1], antes: ([["bold", viejo.b], ["code", viejo.cod], ["italic", viejo.i], ["strike", viejo.s], ["underline", viejo.u]] as [string, boolean][]).filter((y) => y[1]).map((y) => y[0]) } : {}) };
      leidos.set(rpr, x);
    }
    return x;
  };
  const destino = (href?: string) => (href && esEnlace(href) ? href : undefined);
  const poner = (t: string, nota?: string) => {
    if (!par || (!t && nota === undefined)) return;
    const { f, antes, attrs } = actual ?? { f: NADA }, href = campos.find((c) => c.href)?.href ?? [...enlaces].reverse().find(Boolean), x: Trozo = { ...f, t, coms: [], ...(nota !== undefined ? { nota } : {}), ...(href ? { href } : {}) };
    if (href && !f.enlace) x.u = false; // other programs underline their links by hand
    for (const op of ["ins", "del"] as const) { const r = revisiones.find((y) => y.op === op); if (r) x[op] = cambio(op, r.attrs); else ultimos[op] = null; }
    const ahora = [x.b && "bold", x.cod && "code", x.i && "italic", x.s && "strike", x.u && "underline"].filter(Boolean);
    if (antes && ahora.join() !== antes.join()) x.formato = cambio("formato", attrs!, false, [...antes, ...(href ? [`link:${href}`] : [])].sort()); else ultimos.formato = null;
    for (const id of abiertos) { const c = comentarios.get(id); if (!c) continue; empieza(c); x.coms.push(c.id); if (!x.del) { c.cita += (c.cita && c.parrafo !== par ? "\n" : "") + t; c.parrafo = par; } }
    par.trozos.push(x);
  };
  const imagen = (x: string) => {
    const src = partes.imagen?.(rutas.get(/r:embed="([^"]+)"/.exec(x)?.[1] ?? "") ?? ""), px = (k: string) => Number(new RegExp(`<wp:extent[^>]*\\b${k}="(\\d+)"`).exec(x)?.[1] ?? 0);
    if (!src || !par) return;
    const tam = (k: string) => Math.max(1, Math.round(px(k) / 9525)) || 600, pct = px("cx") ? Math.max(5, Math.min(100, Math.round((px("cx") / (ancho > 0 ? ancho : 6 * 914400)) * 100))) : 100;
    par.fotos.push({ tag: "img", t: "", rp: revisiones.map((r) => `${r.op}:${cambio(r.op, r.attrs)}`), html: `<img src="${src}" alt="${esc(dec(/\bdescr="([^"]*)"/.exec(x)?.[1] ?? "")).replace(/"/g, "&quot;")}" data-w="${tam("cx")}" data-h="${tam("cy")}" data-ancho="${pct}">` });
  };
  const cerrarTabla = () => {
    const comunes = (["ins", "del"] as const).filter((op) => trs.length && trs.every((f) => f.ops.some((o) => o.op === op)));
    const quedan = trs.filter((f) => comunes.includes("del") || !f.ops.some((o) => o.op === "del")), rp = comunes.map((op) => `${op}:${cambio(op, trs[0].ops.find((o) => o.op === op)!.attrs, true)}`);
    filas += trs.filter((f) => f.ops.some((o) => !comunes.includes(o.op))).length;
    const t = quedan.flatMap((f) => f.celdas.map((c) => c.html)).join(" ").replace(/<[^>]+>/g, " ").trim();
    if (t && quedan.length) piezas.push({ tag: "table", html: tabla(unir(quedan)), t, rp });
    trs = [];
  };

  ETIQUETA.lastIndex = 0;
  for (let m: RegExpExecArray | null; (m = ETIQUETA.exec(xml)); ) {
    const [todo, cierra, nombre, attrs, sola] = m;
    let dentro = "";
    if (ENTERAS.has(nombre) && !cierra && !sola) {
      const sigue = ETIQUETA.lastIndex, hasta = (n: string, de: number) => xml.indexOf(`</${n}>`, de);
      let fin = hasta(nombre, sigue);
      // The old format is inside, and it can be an empty element. The search starts at this element: `fin` never goes back.
      if (nombre === "w:rPr" && xml.slice(sigue, fin).includes("<w:rPrChange")) { const c = hasta("w:rPrChange", sigue); if (c >= 0) fin = hasta(nombre, c); }
      if (fin < 0) continue;
      dentro = xml.slice(ETIQUETA.lastIndex, fin);
      ETIQUETA.lastIndex = fin + nombre.length + 3;
    }
    switch (nombre) {
      case "w:p":
        if (cierra) { const q = pila.pop(); par = pila[pila.length - 1]; if (q) cerrarParrafo(q); }
        else if (!sola) { par = { ppr: "", trozos: [], fotos: [], coms: [] }; pila.push(par); }
        break;
      case "w:pPr": if (par) par.ppr = dentro; break;
      case "w:r": actual = null; break;
      case "w:rPr": actual = leerFormato(dentro); break;
      case "w:t": case "w:delText": poner(dec(dentro)); break;
      case "w:tab": case "w:ptab": poner(" "); break;
      case "w:noBreakHyphen": poner("-"); break;
      case "w:cr": poner("\n"); break;
      case "w:br": if (!/w:type="(?:page|column)"/.test(attrs)) poner("\n"); else if (par && attrs.includes('"page"')) par.salto = true; break;
      case "w:footnoteReference": case "w:endnoteReference": { const n = (nombre === "w:footnoteReference" ? pies : finales).get(at(attrs, "w:id")); if (n) poner("", n); break; }
      case "w:drawing": imagen(dentro); break;
      case "w:ins": case "w:del": case "w:moveTo": case "w:moveFrom": if (cierra) revisiones.pop(); else if (!sola) revisiones.push({ op: OPS[nombre.slice(2)], attrs }); break;
      case "w:hyperlink": if (cierra) enlaces.pop(); else if (!sola) enlaces.push(destino(rutas.get(at(attrs, "r:id")))); break;
      case "w:fldSimple": if (cierra) enlaces.pop(); else if (!sola) enlaces.push(destino(/HYPERLINK\s+"([^"]+)"/.exec(at(attrs, "w:instr"))?.[1])); break;
      case "w:instrText": if (campos.length) campos[campos.length - 1].instr += dec(dentro); break;
      case "w:fldChar": {
        const que = at(attrs, "w:fldCharType"), c = campos[campos.length - 1];
        if (que === "begin") campos.push({ instr: "", lista: false }); else if (que === "end") campos.pop(); else if (c) c.href = destino(/^\s*HYPERLINK\s+"([^"]+)"/.exec(c.instr)?.[1]);
        break;
      }
      case "w:commentRangeStart": if (comentarios.has(at(attrs, "w:id"))) abiertos.add(at(attrs, "w:id")); break;
      case "w:commentRangeEnd": abiertos.delete(at(attrs, "w:id")); break;
      case "w:commentReference": { const c = comentarios.get(at(attrs, "w:id")); if (c && !dichos.includes(c)) { empieza(c); par?.coms.push(c.id); } break; }
      case "w:tbl":
        if (!cierra) { hondo(++tablaEn); if (tablaEn === 1) { asentar(); suelta(); } }
        else if (tablaEn && !--tablaEn) { cerrarTabla(); asentar(); }
        break;
      case "w:tr": if (tablaEn === 1) { if (!cierra) tr = { cab: false, celdas: [], ops: [] }; else if (tr.celdas.length) trs.push(tr); } break;
      case "w:trPr": if (tablaEn === 1) { tr.cab = puesto(dentro, "tblHeader"); tr.ops = [...dentro.matchAll(/<w:(ins|del)\b([^>]*)>/g)].map((x) => ({ op: x[1] as Op, attrs: x[2] })); } break;
      case "w:gridSpan": if (tablaEn === 1 && celda) tc.cs = Math.max(1, Number(at(attrs, "w:val")) || 1); break;
      case "w:vMerge": if (tablaEn === 1 && celda) tc.sigue = at(attrs, "w:val") !== "restart"; break;
      case "w:tc":
        if (tablaEn !== 1) break;
        if (!cierra) { celda = []; tc = { cs: 1, sigue: false }; pendientes = []; ultimo = null; }
        else {
          const suyas = (celda ?? []).filter((x) => x.tag === "p"), fotos = (celda ?? []).filter((x) => x.tag === "img");
          asentar();
          // The header of a table is bold in Word. In the app, its style says so.
          tr.celdas.push({ ...tc, html: suyas.map((x) => `<p${x.rp.length ? ` data-rp="${x.rp.join(" ")}"` : ""}>${tr.cab ? x.html.replace(/<\/?strong>/g, "") : x.html}</p>`).join("") || "<p></p>" });
          celda = null;
          piezas.push(...fotos); // a cell of Shakes has only text: the picture goes before the table
        }
        break;
      default: void todo;
    }
  }
  asentar();

  // ---------- Pieces -> blocks ----------
  const bloques: Bloque[] = [];
  for (let i = 0; i < piezas.length; i++) {
    const p = piezas[i], rp = (x: Pieza) => (x.rp.length ? ` data-rp="${x.rp.join(" ")}"` : ""), como = (x: Pieza) => (x.tag === "pre" ? `<pre${rp(x)}><code>${x.html}</code></pre>` : `<${x.tag}${rp(x)}>${x.html}</${x.tag}>`);
    if (p.h) bloques.push(p.h);
    else if (p.tag === "salto") { const sigue = piezas.slice(i + 1).find((x) => x.tag !== "salto" && x.tag !== "com"), antes = [...piezas.slice(0, i)].reverse().find((x) => x.tag !== "com"); if (antes && sigue && sigue.tag !== "h" && antes.tag !== "h" && antes.tag !== "salto") bloques.push({ h: false, t: "", bloque: '<hr data-salto="">' }); } // before a title, the chapter starts its page
    else if (p.tag === "hr") bloques.push(p.rp.length ? { h: false, t: "", bloque: `<hr${rp(p)}>` } : { h: false, t: p.t });
    else if (p.tag === "img" || p.tag === "table") bloques.push({ h: false, t: p.t, bloque: p.html.replace(/>/, `${rp(p)}>`) });
    else if (p.cajas?.length) {
      const suyas = [p];
      while (piezas[i + 1]?.cajas?.[0] === p.cajas[0]) suyas.push(piezas[++i]);
      bloques.push({ h: false, t: suyas.map((x) => x.t).join(" "), bloque: envolver(suyas.map((x) => ({ html: como(x), cajas: x.cajas }))) });
    } else bloques.push(p.tag === "p" && !p.rp.length ? { h: false, t: p.t, html: p.html } : { h: false, t: p.t, bloque: como(p) });
  }
  // A comment with its text only in a title, or with no text, is on the chapter.
  const anclados = new Set(bloques.flatMap((b) => (b.h ? [] : [...(b.bloque ?? b.html ?? "").matchAll(/ data-c="([^"]+)"/g)].map((x) => x[1]))));
  return { bloques, cambios, filas, comentarios: dichos.map(({ parrafo: _, ...c }: ComentarioDocx & { parrafo?: Parrafo }) => ({ ...c, cita: anclados.has(c.id) ? c.cita.trim() : "" })) };
}
