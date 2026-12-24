// The anchor of a comment is a mark in the text: `<span data-c="id">` (COM-01). These functions work on the HTML of a chapter.
// Test: node src/anclas.test.ts
import { desenvolver, mapaDe, textoDe } from "./texto.ts";
import { scenes, type Node } from "./tree.ts";

// The id as it is in the HTML. The id of a comment from a reader has the name of the reader, with any character.
export const ancla = (id: string) => id.replace(/[^\p{L}\p{N}:_-]/gu, "_");
const tag = (id: string) => ` data-c="${ancla(id)}"`;
export const anclado = (html: string | undefined, id: string) => !!html?.includes(tag(id));
export const quitarAncla = (html: string, id: string) => (anclado(html, id) ? desenvolver(html, (x) => x.includes(tag(id))) : html);

export interface Rango { desde: number; hasta: number; id: string } // positions in the HTML
// Puts the marks (`atributo` gives the one of an id). Each piece of text gets its own `span`, thus the tags are always well nested. The editor makes one mark of them.
export function marcar(html: string, rangos: Rango[], atributo = tag): string {
  const cortes = [...new Set(rangos.flatMap((r) => [r.desde, r.hasta]))].sort((a, b) => a - b);
  let k = 0;
  return html.replace(/<[^>]*>|[^<]+/g, (pieza: string, en: number) => {
    if (pieza[0] === "<") return pieza;
    while (k < cortes.length && cortes[k] <= en) k++;
    let out = "", desde = en;
    const fin = en + pieza.length, cerrar = (hasta: number) => {
      const suyos = rangos.filter((r) => r.desde <= desde && r.hasta >= hasta);
      out += suyos.map((r) => `<span${atributo(r.id)}>`).join("") + html.slice(desde, hasta) + "</span>".repeat(suyos.length);
      desde = hasta;
    };
    for (; k < cortes.length && cortes[k] < fin; k++) cerrar(cortes[k]);
    cerrar(fin);
    return out;
  });
}

// Looks for each quote one time in the chapter and marks it. The spaces and the line ends do not have to be the same. A quote that is not
// there does not change the text: its comment has no anchor.
export function anclar(html: string, citas: { id: string; cita: string }[]): string {
  const faltan = citas.filter((c) => c.cita.trim() && !anclado(html, c.id));
  if (!faltan.length) return html;
  const { texto, origen } = mapaDe(html), rangos: Rango[] = [];
  for (const { id, cita } of faltan) {
    // The old quotes have U+FFFC where the text has a line break or a note.
    const re = new RegExp(cita.trim().split(/[\s\ufffc]+/).filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*"), "u"), m = re.exec(texto);
    if (!m?.[0]) continue;
    const ultimo = origen[m.index + m[0].length - 1]; // the last character can be an entity: the mark goes after all of it
    rangos.push({ id, desde: origen[m.index], hasta: ultimo + (html.slice(ultimo).match(/^&[#\w]+;/)?.[0].length ?? 1) });
  }
  return rangos.length ? marcar(html, rangos) : html;
}

interface ConAncla { id: string; cap: string; cita: string }
export const sinAncla = (c: ConAncla, html: string | undefined) => !!c.cita.trim() && !anclado(html, c.id);
// The same for all the chapters of a book. The book does not change if nothing is found.
export function anclarLibro(book: Node, comentarios: ConAncla[]): Node {
  const por = new Map<string, ConAncla[]>();
  for (const c of comentarios) if (typeof c?.cita === "string" && typeof c.id === "string") por.set(c.cap, [...(por.get(c.cap) ?? []), c]);
  if (!por.size || !scenes(book).some((s) => por.has(s.scene.id))) return book;
  const ir = (n: Node): Node => {
    const suyos = por.get(n.id), content = suyos && n.content ? anclar(n.content, suyos) : n.content, children = n.children.map(ir);
    return content === n.content && children.every((c, i) => c === n.children[i]) ? n : { ...n, content, children };
  };
  return ir(book);
}

// ---------- Margin notes of 2.x (UNI-04) ----------
const SPAN = /<(\/?)span\b((?:"[^"]*"|[^">])*)>/gi; // a value can have «>»
const valor = (s: string) => textoDe(s.replace(/</g, "&lt;"));
interface Nota { id: string; cap: string; cita: string; texto: string; autor: string; fecha: string }
// The tool «Notas al margen» wrote its text in the text of the chapter: `<span data-nota="…">`. Now each note is a comment with its anchor. The
// pieces of one note (bold in the middle, or more than one paragraph) are one comment. A restored version can have a note that is
// already a comment: it finds it again. A copy of the notes stays in `ext.legado`.
export function absorberNotas<P extends { book: Node; ext?: Record<string, any> }>(p: P, ahora: string): P {
  const previos: Nota[] = Array.isArray(p.ext?.comentarios) ? p.ext!.comentarios : [], nuevas: Nota[] = [], autor = p.book.meta?.author ?? "";
  const convertir = (cap: Node): string => {
    const html = cap.content!, pila: boolean[] = [], notas: { texto: string; desde: number; hasta: number; id: string }[] = [], quitar: { desde: number; hasta: number; por: string }[] = [];
    for (const m of html.matchAll(SPAN)) {
      const en = m.index!, fin = en + m[0].length;
      if (m[1]) { if (pila.pop()) { const n = notas[notas.length - 1]; if (n) n.hasta = en; quitar.push({ desde: en, hasta: fin, por: n?.id ? "</span>" : "" }); } continue; }
      const nota = / data-nota="([^"]*)"/.exec(m[2]);
      pila.push(!!nota);
      if (!nota) continue;
      const texto = valor(nota[1]).trim(), ult = notas[notas.length - 1];
      if (!ult || ult.texto !== texto || textoDe(html.slice(ult.hasta, en)).trim() || /<(?:hr|img|table)\b/.test(html.slice(ult.hasta, en))) notas.push({ texto, desde: fin, hasta: fin, id: texto ? crypto.randomUUID() : "" });
      const n = notas[notas.length - 1];
      quitar.push({ desde: en, hasta: fin, por: n.id ? `<span${tag(n.id)}>` : "" });
    }
    let out = "", i = 0;
    for (const q of quitar) { out += html.slice(i, q.desde) + q.por; i = q.hasta; }
    out += html.slice(i);
    for (const n of notas) if (n.id) {
      const cita = textoDe(html.slice(n.desde, n.hasta)).trim(), ya = previos.find((c) => c?.cap === cap.id && c.texto === n.texto && c.cita === cita && !anclado(cap.content, c.id));
      if (ya) out = out.split(tag(n.id)).join(tag(ya.id)); else nuevas.push({ id: n.id, cap: cap.id, cita, texto: n.texto, autor, fecha: ahora });
    }
    return out;
  };
  const ir = (n: Node): Node => { const content = n.content?.includes(' data-nota="') ? convertir(n) : n.content, children = n.children.map(ir); return content === n.content && children.every((c, i) => c === n.children[i]) ? n : { ...n, ...(content !== undefined ? { content } : {}), children }; };
  const book = ir(p.book);
  if (book === p.book) return p;
  if (!nuevas.length) return { ...p, book };
  const { ext = {} } = p, copia = nuevas.map(({ cap, cita, texto }) => ({ cap, cita, texto }));
  return { ...p, book, ext: { ...ext, comentarios: [...previos, ...nuevas], migrado: { ...ext.migrado, notas: ahora }, legado: { ...ext.legado, notas: [...(Array.isArray(ext.legado?.notas) ? ext.legado.notas : []), ...copia] } } };
}
