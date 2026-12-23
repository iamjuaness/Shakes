// The anchor of a comment is a mark in the text: `<span data-c="id">` (COM-01). These functions work on the HTML of a chapter.
// Test: node src/anclas.test.ts
import { desenvolver, mapaDe } from "./texto.ts";
import { scenes, type Node } from "./tree.ts";

// The id as it is in the HTML. The id of a comment from a reader has the name of the reader, with any character.
export const ancla = (id: string) => id.replace(/[^\p{L}\p{N}:_-]/gu, "_");
const tag = (id: string) => ` data-c="${ancla(id)}"`;
export const anclado = (html: string | undefined, id: string) => !!html?.includes(tag(id));
export const quitarAncla = (html: string, id: string) => (anclado(html, id) ? desenvolver(html, (x) => x.includes(tag(id))) : html);

interface Rango { desde: number; hasta: number; id: string } // positions in the HTML
// Puts the marks. Each piece of text gets its own `span`, thus the tags are always well nested. The editor makes one mark of them.
function marcar(html: string, rangos: Rango[]): string {
  const cortes = [...new Set(rangos.flatMap((r) => [r.desde, r.hasta]))].sort((a, b) => a - b);
  let k = 0;
  return html.replace(/<[^>]*>|[^<]+/g, (pieza: string, en: number) => {
    if (pieza[0] === "<") return pieza;
    while (k < cortes.length && cortes[k] <= en) k++;
    let out = "", desde = en;
    const fin = en + pieza.length, cerrar = (hasta: number) => {
      const suyos = rangos.filter((r) => r.desde <= desde && r.hasta >= hasta);
      out += suyos.map((r) => `<span${tag(r.id)}>`).join("") + html.slice(desde, hasta) + "</span>".repeat(suyos.length);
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
