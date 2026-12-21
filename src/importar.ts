import { strFromU8, unzipSync } from "fflate";
import { t } from "./i18n.ts";
// Puro: Markdown / texto de DOCX -> escenas. Un título (#, o estilo Título/Heading) abre una escena nueva.
// n = nivel del título (1 = el más alto); html: texto de un párrafo ya con formato; bloque: elemento completo (lista, tabla, cita, imagen)
export interface Bloque { h: boolean; t: string; n?: number; html?: string; bloque?: string }
export type Tipo = "part" | "chapter" | "scene";
export interface Est { tipo: Tipo; titulo: string; html: string; hijos: Est[] }

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const dec = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

// Marcas dentro de un párrafo: negrita, cursiva, enlaces web, notas (`^[…]` y `[^1]`) y caracteres escapados con «\\».
const pie = (texto: string) => (texto ? `<span data-pie="${encodeURIComponent(texto)}"></span>` : "");
function inline(texto: string, notas: Map<string, string> = new Map()): string {
  const guardados: string[] = []; // lo que ya no se debe interpretar
  const guarda = (x: string) => `\uE000${guardados.push(x) - 1}\uE001`;
  return esc(texto.replace(/[\uE000\uE001]/g, ""))
    .replace(/\\([\\`*_{}[\]()#+\-.!|>~^])/g, (_, c) => guarda(c))
    .replace(/`([^`]+)`/g, (_, c) => guarda(`<code>${c}</code>`))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\^\[([^\]]+)\]/g, (_, n) => guarda(pie(dec(n))))
    .replace(/\[\^([^\]]+)\]/g, (m, n) => (notas.has(n) ? guarda(pie(notas.get(n)!)) : m))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)"]+|mailto:[^\s)"]+)[^)]*\)/g, (_, t, u) => `${guarda(`<a href="${u}">`)}${t}${guarda("</a>")}`)
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, "<strong>$1</strong>").replace(/(?<![\p{L}\p{N}_])__(?=\S)(.+?)(?<=\S)__(?![\p{L}\p{N}_])/gu, "<strong>$1</strong>")
    .replace(/\*(?=\S)(.+?)(?<=\S)\*/g, "<em>$1</em>").replace(/(?<![\p{L}\p{N}_])_(?=\S)(.+?)(?<=\S)_(?![\p{L}\p{N}_])/gu, "<em>$1</em>")
    .replace(/\uE000(\d+)\uE001/g, (_, k) => guardados[+k]);
}

const FILA_MD = /^\s*\|.*\|\s*$/;
const celdasMd = (l: string) => l.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim());
const tabla = (filas: { cab: boolean; celdas: string[] }[]) =>
  `<table><tbody>${filas.map((f) => `<tr>${f.celdas.map((c) => `<${f.cab ? "th" : "td"} colspan="1" rowspan="1">${c}</${f.cab ? "th" : "td"}>`).join("")}</tr>`).join("")}</tbody></table>`;

export function mdBloques(texto: string): Bloque[] {
  const notas = new Map<string, string>();
  const lineas = texto.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n").filter((l) => {
    const n = l.match(/^\[\^([^\]]+)\]:\s*(.+)$/);
    if (n) notas.set(n[1], n[2].trim());
    return !n;
  });
  const con = (x: string) => inline(x, notas);
  const out: Bloque[] = [];
  let par: string[] = [];
  const flush = () => {
    if (!par.length) return;
    const t = par.map((l) => l.trim()).join(" ");
    // Dos espacios (o «\\») al final de una línea: salto de línea dentro del párrafo.
    const conSalto = par.some((l, i) => i < par.length - 1 && /(?: {2,}|\\)$/.test(l));
    out.push(conSalto ? { h: false, t, html: par.map((l, i) => con(l.trim().replace(/\\$/, "")) + (i === par.length - 1 ? "" : /(?: {2,}|\\)$/.test(l) ? "<br>" : " ")).join("") } : { h: false, t, html: con(t) });
    par = [];
  };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    const h = l.match(/^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/);
    const item = l.match(/^\s{0,3}(?:([-+*])|(\d{1,9})[.)])\s+(.+)$/);
    if (/^\s*(```|~~~)/.test(l)) { // bloque de código: se conserva tal cual
      flush();
      const cod: string[] = [];
      while (++i < lineas.length && !/^\s*(```|~~~)/.test(lineas[i])) cod.push(lineas[i]);
      if (cod.length) out.push({ h: false, t: cod.join("\n"), bloque: `<pre><code>${esc(cod.join("\n"))}</code></pre>` });
    } else if (h) { flush(); if (h[2]) out.push({ h: true, t: plano(con(h[2])), n: h[1].length }); }
    else if (!l.trim()) flush();
    else if (par.length === 1 && /^(=+|-{3,})\s*$/.test(l)) { const t = plano(con(par[0].trim())); par = []; out.push({ h: true, t, n: l[0] === "=" ? 1 : 2 }); }
    else if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(l)) { flush(); out.push({ h: false, t: "* * *" }); }
    else if (/^\s{0,3}>/.test(l)) {
      flush();
      const q: string[][] = [[]];
      for (; i < lineas.length && /^\s{0,3}>/.test(lineas[i]); i++) { const x = lineas[i].replace(/^\s{0,3}>\s?/, ""); if (x.trim()) q[q.length - 1].push(x.trim()); else if (q[q.length - 1].length) q.push([]); }
      i--;
      const ps = q.filter((x) => x.length).map((x) => x.join(" "));
      if (ps.length) out.push({ h: false, t: ps.join(" "), bloque: `<blockquote>${ps.map((x) => `<p>${con(x)}</p>`).join("")}</blockquote>` });
    } else if (item && !par.length) {
      const orden = !!item[2], xs = [item[3]];
      for (; i + 1 < lineas.length; i++) {
        const s = lineas[i + 1], m = s.match(/^\s*(?:([-+*])|(\d{1,9})[.)])\s+(.+)$/);
        if (m && !!m[2] === orden) xs.push(m[3]);
        else if (s.trim() && !m && /^\s{2,}/.test(s)) xs[xs.length - 1] += " " + s.trim();
        else break;
      }
      out.push({ h: false, t: xs.join(" "), bloque: lista(orden, xs.map((x) => `<p>${con(x.trim())}</p>`)) });
    } else if (!par.length && FILA_MD.test(l) && /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(lineas[i + 1] ?? "")) {
      const filas = [{ cab: true, celdas: celdasMd(l) }];
      for (i += 2; i < lineas.length && FILA_MD.test(lineas[i]); i++) filas.push({ cab: false, celdas: celdasMd(lineas[i]) });
      i--;
      out.push({ h: false, t: filas.flatMap((f) => f.celdas).join(" "), bloque: tabla(filas.map((f) => ({ ...f, celdas: f.celdas.map((c) => `<p>${con(c)}</p>`) }))) });
    } else par.push(l);
  }
  flush();
  return out;
}
const plano = (html: string) => dec(html.replace(/<[^>]+>/g, "")).trim();
const lista = (orden: boolean, items: string[]) => `<${orden ? "ol" : "ul"}>${items.map((x) => `<li>${x}</li>`).join("")}</${orden ? "ol" : "ul"}>`;

const textos = (xml: string) => dec([...xml.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:noBreakHyphen\s*\/>/g)].map((x) => x[1] ?? (x[0].startsWith("<w:tab") ? " " : "-")).join(""));
const marcado = (rpr: string, e: string) => new RegExp(`<w:${e}(?:\\s*/>| w:val="(?!0|false)[^"]*"\\s*/>)`).test(rpr);
// Notas al pie de word/footnotes.xml por número (sin los separadores).
const notasDe = (xml = "") => new Map([...xml.matchAll(/<w:footnote\b(?![^>]*w:type=)[^>]*w:id="(\d+)"[^>]*>([\s\S]*?)<\/w:footnote>/g)].map((m) => [m[1], textos(m[2]).trim()]));

// Un párrafo de Word con sus negritas, cursivas, saltos y notas. El texto borrado con control de cambios no cuenta.
function parrafoHtml(p: string, notas: Map<string, string>): string {
  const tramos: { s: string; b: boolean; i: boolean }[] = [];
  for (const [, r] of p.matchAll(/<w:r(?: [^>]*)?>([\s\S]*?)<\/w:r>/g)) {
    const rpr = r.match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] ?? "";
    const b = marcado(rpr, "b"), i = marcado(rpr, "i");
    for (const m of r.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:br\s*\/>|<w:footnoteReference [^>]*w:id="(\d+)"[^>]*\/>|<w:tab\s*\/>|<w:noBreakHyphen\s*\/>/g)) {
      const s = m[1] !== undefined ? esc(dec(m[1])) : m[2] !== undefined ? (notas.get(m[2]) ? `<span data-pie="${encodeURIComponent(notas.get(m[2])!)}"></span>` : "") : m[0].startsWith("<w:tab") ? " " : m[0].startsWith("<w:no") ? "-" : "<br>";
      const ult = tramos[tramos.length - 1];
      if (ult && ult.b === b && ult.i === i) ult.s += s;
      else if (s) tramos.push({ s, b, i });
    }
  }
  return tramos.map((x) => { const t = x.i ? `<em>${x.s}</em>` : x.s; return x.b ? `<strong>${t}</strong>` : t; }).join("").trim();
}

// Partes del .docx que dan sentido al texto. Sin ellas se importa igual, con menos detalle.
export interface PartesDocx { estilos?: string; numeracion?: string; relaciones?: string; imagen?: (ruta: string) => string | undefined } // imagen: «media/x.jpeg» -> data URL

// Nivel de título de cada estilo. Word cambia el identificador según el idioma («Ttulo1», «berschrift1»), pero no el nombre interno («heading 1»).
function nivelesDe(xml = ""): Map<string, number> {
  const out = new Map<string, number>();
  for (const [, id, dentro] of xml.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
    const n = dentro.match(/<w:name w:val="(?:heading (\d)|(title))"/i);
    if (n) out.set(id, Number(n[1]) || 1);
  }
  return out;
}
// Listas numeradas: numId -> ¿lleva números? (si no, viñetas).
function numeradas(xml = ""): Set<string> {
  const abs = new Set([...xml.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)].filter((m) => !/^[\s\S]*?<w:numFmt w:val="(?:bullet|none)"/.test(m[2].split("</w:lvl>")[0])).map((m) => m[1]));
  return new Set([...xml.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>([\s\S]*?)<\/w:num>/g)].filter((m) => abs.has(m[2].match(/<w:abstractNumId w:val="(\d+)"/)?.[1] ?? "")).map((m) => m[1]));
}
// Trozos de primer nivel: tablas enteras (aunque lleven otra dentro) y párrafos sueltos.
function trozosDocx(xml: string): string[] {
  const out: string[] = [];
  let prof = 0, ini = 0;
  for (const m of xml.matchAll(/<w:tbl>|<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>/g)) {
    if (m[0] === "<w:tbl>") { if (!prof++) ini = m.index!; }
    else if (m[0] === "</w:tbl>") { if (prof && !--prof) out.push(xml.slice(ini, m.index! + m[0].length)); }
    else if (!prof) out.push(m[0]);
  }
  return out;
}

// `xml` = contenido de word/document.xml; `notas` = word/footnotes.xml.
export function docxBloques(xml: string, notas?: string, partes: PartesDocx = {}): Bloque[] {
  const pies = notasDe(notas), niveles = nivelesDe(partes.estilos), orden = numeradas(partes.numeracion);
  const rutas = new Map([...(partes.relaciones ?? "").matchAll(/<Relationship\b[^>]*>/g)].map((m) => [m[0].match(/\bId="([^"]+)"/)?.[1] ?? "", m[0].match(/\bTarget="([^"]+)"/)?.[1] ?? ""]));
  const out: Bloque[] = [];
  let items: { orden: boolean; html: string[]; t: string[] } | null = null;
  const cerrar = () => { if (items) out.push({ h: false, t: items.t.join(" "), bloque: lista(items.orden, items.html) }); items = null; };
  // La copia para programas antiguos repite el texto; los párrafos vacíos autocerrados se comerían el siguiente.
  const limpio = xml.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, "").replace(/<w:p(?: [^>]*)?\/>/g, "");
  for (const x of trozosDocx(limpio)) {
    if (x.startsWith("<w:tbl>")) {
      cerrar();
      const filas = [...x.matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map((f) => ({ cab: false, celdas: [...f[0].matchAll(/<w:tc[ >][\s\S]*?<\/w:tc>/g)].map((c) => [...c[0].matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((p) => `<p>${parrafoHtml(p[0], pies)}</p>`).join("") || "<p></p>") })).filter((f) => f.celdas.length);
      if (textos(x).trim() && filas.length) out.push({ h: false, t: textos(x).trim(), bloque: tabla(filas) });
      continue;
    }
    const estilo = x.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? "", propio = estilo.match(/^(?:Heading|Ttulo|Título|Title)(\d?)$/i);
    const n = propio ? Number(propio[1]) || 1 : niveles.get(estilo), t = textos(x).trim();
    if (n && t) { cerrar(); out.push({ h: true, n, t }); continue; }
    const html = parrafoHtml(x, pies), num = x.match(/<w:numPr>[\s\S]*?<w:numId w:val="(\d+)"/)?.[1];
    const vineta = !num && t.startsWith("• "); // así escribe las listas la exportación a Word de Shakes
    if (t && ((num && num !== "0") || vineta)) {
      const o = !!num && orden.has(num);
      if (items && items.orden !== o) cerrar();
      items ??= { orden: o, html: [], t: [] };
      items.html.push(`<p>${vineta ? html.replace(/^((?:<\w+>)*)• /, "$1") : html}</p>`);
      items.t.push(t);
      continue;
    }
    cerrar();
    if (t) out.push(/^(?:Intense)?Quote$|^Cita/i.test(estilo) ? { h: false, t, bloque: `<blockquote><p>${html}</p></blockquote>` } : { h: false, t, html });
    for (const d of x.matchAll(/<w:drawing>[\s\S]*?<\/w:drawing>/g)) {
      const src = partes.imagen?.(rutas.get(d[0].match(/r:embed="([^"]+)"/)?.[1] ?? "") ?? "");
      const px = (k: string) => Math.max(1, Math.round(Number(d[0].match(new RegExp(`<wp:extent[^>]*\\b${k}="(\\d+)"`))?.[1] ?? 0) / 9525)) || 600;
      if (src) out.push({ h: false, t: "", bloque: `<img src="${src}" alt="${(d[0].match(/\bdescr="([^"]*)"/)?.[1] ?? "").replace(/&lt;|&gt;/g, "")}" data-w="${px("cx")}" data-h="${px("cy")}" data-ancho="100">` });
    }
  }
  cerrar();
  return out;
}

export interface ComentarioDocx { autor: string; texto: string; cita: string; capitulo: string }
// Comentarios de Word (word/comments.xml) con el texto señalado y el capítulo donde están.
export function docxComentarios(xml: string, comentarios = ""): ComentarioDocx[] {
  const lista = new Map([...comentarios.matchAll(/<w:comment\b([^>]*)>([\s\S]*?)<\/w:comment>/g)].map((m) => [m[1].match(/w:id="(\d+)"/)?.[1], { autor: dec(m[1].match(/w:author="([^"]*)"/)?.[1] ?? ""), texto: textos(m[2]).trim() }]));
  const out: ComentarioDocx[] = [];
  let capitulo = "";
  for (const [p] of xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)) {
    if (/<w:pStyle w:val="(?:Heading|Ttulo|Título|Title)\d?"/i.test(p)) { capitulo = textos(p).trim(); continue; }
    for (const m of p.matchAll(/<w:commentRangeStart [^>]*w:id="(\d+)"[^>]*\/>/g)) {
      const c = lista.get(m[1]);
      if (!c) continue;
      const resto = p.slice(m.index! + m[0].length), fin = resto.search(new RegExp(`<w:commentRangeEnd [^>]*w:id="${m[1]}"`));
      out.push({ ...c, cita: textos(fin < 0 ? resto : resto.slice(0, fin)).trim(), capitulo });
    }
  }
  return out;
}

const ORDEN: Tipo[] = ["part", "chapter", "scene"];
const PALABRA: [RegExp, Tipo][] = [[/^(?:(?:primera|segunda|tercera|cuarta|quinta|sexta|última|first|second|third|fourth|fifth|last) )?(?:parte|part)\b/i, "part"], [/^(cap[ií]tulo|cap\.|chapter)\b/i, "chapter"], [/^(escena|scene)\b/i, "scene"]];

// Qué es cada nivel de título: por la palabra («Parte», «Capítulo», «Escena») y, si no, por cuántos niveles hay:
// 1 nivel = capítulos; 2 = capítulos y escenas; 3+ = partes, capítulos y escenas. Las escenas no son nodos: son
// cambios de escena (<hr>) dentro del capítulo. `conTitulo`: el documento traía además el título de la obra; entonces 2 = partes y
// capítulos (así exporta Shakes, y así no se pierde ningún nombre).
export function tiposPorNivel(bloques: Bloque[], conTitulo = false): Map<number, Tipo> {
  const hs = bloques.filter((b) => b.h);
  const niveles = [...new Set(hs.map((b) => b.n ?? 1))].sort((a, b) => a - b);
  const out = new Map<number, Tipo>();
  for (const n of niveles) {
    const t = hs.find((b) => (b.n ?? 1) === n && PALABRA.some(([re]) => re.test(b.t)));
    if (t) out.set(n, PALABRA.find(([re]) => re.test(t.t))![1]);
  }
  niveles.forEach((n, i) => {
    if (out.has(n)) return;
    const prev = [...niveles.slice(0, i)].reverse().find((m) => out.has(m));
    const next = niveles.slice(i + 1).find((m) => out.has(m));
    const k = prev !== undefined ? ORDEN.indexOf(out.get(prev)!) + (i - niveles.indexOf(prev)) : next !== undefined ? ORDEN.indexOf(out.get(next)!) - (niveles.indexOf(next) - i) : (niveles.length === 1 ? 1 : niveles.length === 2 && !conTitulo ? i + 1 : i);
    out.set(n, ORDEN[Math.min(2, Math.max(0, k))]);
  });
  return out;
}

// Un documento que empieza por el título de la obra (un solo título del nivel más alto, con otros debajo): ese título no es un capítulo.
function sinTitulo(bs: Bloque[]): Bloque[] {
  const hs = bs.filter((b) => b.h), alto = Math.min(...hs.map((b) => b.n ?? 1));
  const solo = bs[0]?.h && (bs[0].n ?? 1) === alto && hs.length > 1 && hs.filter((b) => (b.n ?? 1) === alto).length === 1 && !PALABRA.some(([re]) => re.test(bs[0].t));
  return solo ? bs.slice(1) : bs;
}

// Arma el árbol del libro (partes y capítulos) con lo que el documento trae. El texto va en los capítulos: si una
// parte trae texto suelto se crea un «Capítulo 1» dentro. `titulo` nombra el texto anterior al primer título.
export function estructura(todos: Bloque[], titulo: string): Est[] {
  const bloques = sinTitulo(todos);
  const tipos = tiposPorNivel(bloques, bloques !== todos);
  const escena = Math.min(...[...tipos].filter(([, x]) => x === "scene").map(([n]) => n)); // los títulos por debajo de la escena son subtítulos del texto
  const raiz: Est[] = [];
  const pila: Est[] = []; // camino abierto, de fuera adentro
  const rango = (t: Tipo) => ORDEN.indexOf(t);
  let cap: Est | null = null;
  const nuevo = (tipo: Tipo, t: string): Est => ({ tipo, titulo: t, html: "", hijos: [] });
  const capitulo = () => {
    if (cap) return cap;
    cap = nuevo("chapter", pila.length ? `${t("kindT.chapter")} 1` : titulo);
    (pila.length ? pila[pila.length - 1].hijos : raiz).push(cap);
    return cap;
  };
  for (const b of bloques) {
    const tipo = b.h ? tipos.get(b.n ?? 1)! : null;
    if (tipo === "scene" && (b.n ?? 1) > escena) { capitulo().html += `<h2>${esc(b.t)}</h2>`; continue; }
    if (tipo === "scene") { const c = capitulo(); if (c.html) c.html += "<hr>"; continue; }
    if (tipo) {
      const e = nuevo(tipo, b.t);
      while (pila.length && rango(pila[pila.length - 1].tipo) >= rango(e.tipo)) pila.pop();
      (pila.length ? pila[pila.length - 1].hijos : raiz).push(e);
      pila.push(e);
      cap = tipo === "chapter" ? e : null;
    } else if (/^(?:\*\s*){3}$/.test(b.t)) { const c = capitulo(); if (c.html) c.html += "<hr>"; }
    else capitulo().html += b.bloque ?? `<p>${b.html ?? inline(b.t)}</p>`;
  }
  return raiz;
}

// ---------- Leer un documento ----------
export const MAX_DOC = 60_000_000; // bytes descomprimidos de un .docx: por encima se rechaza (un archivo trucado puede ocupar gigas)
export interface Documento { bloques: Bloque[]; comentarios: ComentarioDocx[]; avisos: Aviso[] }
export interface Aviso { que: "escenas" | "imagenes" | "objetos" | "codificacion"; n: number }

// Texto de un archivo: UTF-8, UTF-16 con marca o, si no es UTF-8 válido, Windows-1252 (Bloc de notas antiguo).
export function textoDe(b: Uint8Array): { texto: string; antiguo: boolean } {
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return { texto: new TextDecoder(b[0] === 0xff ? "utf-16le" : "utf-16be").decode(b), antiguo: false };
  try { return { texto: new TextDecoder("utf-8", { fatal: true }).decode(b), antiguo: false }; }
  catch { return { texto: new TextDecoder("windows-1252").decode(b), antiguo: true }; }
}
const MIME: Record<string, string> = { jpg: "jpeg", jpeg: "jpeg", png: "png", gif: "gif", bmp: "bmp", webp: "webp" };
const enBase64 = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

// Lee Markdown, texto o Word. Los avisos dicen lo que el documento trae y Shakes no puede conservar.
export function leerDocumento(nombre: string, datos: Uint8Array): Documento {
  const avisos: Aviso[] = [];
  const avisa = (que: Aviso["que"], n: number) => { if (n) avisos.push({ que, n }); };
  let bloques: Bloque[], comentarios: ComentarioDocx[] = [];
  if (/\.docx$/i.test(nombre)) {
    let total = 0;
    const z = unzipSync(datos, { filter: (f) => { if (!/^word\//.test(f.name)) return false; if ((total += f.originalSize) > MAX_DOC) throw new Error("documento demasiado grande"); return true; } });
    const leer = (n: string) => (z[n] ? strFromU8(z[n]) : undefined), doc = leer("word/document.xml");
    if (!doc) throw new Error("sin documento");
    let perdidas = 0;
    const imagen = (ruta: string) => {
      const b = z[ruta.startsWith("/") ? ruta.slice(1) : "word/" + ruta], mime = MIME[ruta.split(".").pop()!.toLowerCase()];
      if (b && mime) return `data:image/${mime};base64,${enBase64(b)}`;
      perdidas++;
    };
    bloques = docxBloques(doc, leer("word/footnotes.xml"), { estilos: leer("word/styles.xml"), numeracion: leer("word/numbering.xml"), relaciones: leer("word/_rels/document.xml.rels"), imagen });
    comentarios = docxComentarios(doc, leer("word/comments.xml"));
    avisa("imagenes", perdidas);
    avisa("objetos", (doc.match(/<m:oMath>|<w:object[ >]|<c:chart /g) ?? []).length);
  } else {
    const { texto, antiguo } = textoDe(datos);
    bloques = mdBloques(texto);
    avisa("codificacion", antiguo ? 1 : 0);
  }
  // El nombre de una escena no se guarda (es un cambio de escena dentro del capítulo): se avisa si decía algo.
  const util = sinTitulo(bloques), tipos = tiposPorNivel(util, util !== bloques), nivel = Math.min(...[...tipos].filter(([, x]) => x === "scene").map(([n]) => n));
  avisa("escenas", util.filter((b) => b.h && (b.n ?? 1) === nivel && !/^(escena|scene)?\s*[\divxlc.]*$/i.test(b.t)).length);
  return { bloques, comentarios, avisos };
}
