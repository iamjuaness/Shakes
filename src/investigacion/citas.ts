// The citations of the text (INV-05). The text keeps only the source and the page: `<cite data-f="f1" data-p="23"></cite>`. What the reader sees is
// calculated here with the style of the project, so a change of a source or of the style changes all of them and the bibliography.
// `resolverCitas` makes the work for the exporters. The editor uses `verCitas` for what it shows. Pure.
// Test: node src/investigacion/citas.test.ts
import { conTexto, esContenedor, esObra, find, htmlFinal, type Node } from "../tree.ts";
import { textoDe } from "../texto.ts";
import { ESTILOS, IDS_ESTILO, lugares, referencias, type IdEstilo, type Lugar } from "./estilos.ts";
import { citadasDe, citadasEn, leerFuentes, type Fuente } from "./fuentes.ts";

export const LUGARES = ["obra", "capitulo"] as const; // where the bibliography goes: at the end of each book, or of each chapter
export interface AjustesCitas { estilo: IdEstilo; lugar: (typeof LUGARES)[number] }
export const leerAjustes = (ext: Record<string, any> | undefined): AjustesCitas => ({
  estilo: IDS_ESTILO.includes(ext?.citas?.estilo) ? ext!.citas.estilo : "apa", lugar: ext?.citas?.lugar === "capitulo" ? "capitulo" : "obra",
});
// The chapter that has the bibliography of a book. It is not in the project: each export makes it.
const ID = "bibliografia:";
export const esBibliografia = (n: Node) => n.id.startsWith(ID);

const UNA = String.raw`<cite\b[^>]*\bdata-f="[^"]*"[^>]*>(?:<\/cite>)?`, HUECO = String.raw`(?:[ \u00a0]|&nbsp;)*`;
const GRUPO = new RegExp(`${HUECO}(${UNA}(?:${HUECO}${UNA})*)`, "g");
interface Cita { id: string; p: string }
const citasDe = (s: string): Cita[] => [...s.matchAll(/<cite\b[^>]*>/g)].map(([x]) => ({ id: x.match(/data-f="([^"]*)"/)![1], p: textoDe(x.match(/data-p="([^"]*)"/)?.[1] ?? "").trim() }));

// The sources of a book (or of a chapter) that has its own list.
interface Unidad { estilo: IdEstilo; lang: string; fuentes: Fuente[]; mapa: Map<string, Fuente>; lugares: Map<string, Lugar>; vistas: Set<string> }
function unidad(ids: string[], todas: Map<string, Fuente>, estilo: IdEstilo, lang: string): Unidad {
  const fuentes = [...new Set(ids)].flatMap((id) => todas.get(id) ?? []);
  return { estilo, lang, fuentes, mapa: todas, lugares: lugares(fuentes, estilo, lang), vistas: new Set() };
}
const mapaDe = (ext: Record<string, any> | undefined) => new Map(leerFuentes(ext).map((f) => [f.id, f]));

// What a group of citations that are together says: «(Marín, 2019, p. 3; Paz, 2020)». HTML.
export const SIN_FUENTE = "[?]"; // the source is not in the project
function decir(cs: Cita[], u: Unidad): string {
  const e = ESTILOS[u.estilo], partes = cs.map(({ id, p }) => {
    const f = u.mapa.get(id), l = u.lugares.get(id) ?? { lang: u.lang, n: u.fuentes.length + 1 }; // not in the text yet: the next number
    if (!f) return SIN_FUENTE;
    const corta = e.corta && u.vistas.has(id);
    u.vistas.add(id);
    return corta ? e.corta!(f, p, l) : e.cita(f, p, l);
  });
  if (e.sistema === "numero") return partes.join(", ");
  return e.sistema === "autor" ? (partes.every((x) => x === SIN_FUENTE) ? SIN_FUENTE : `(${partes.join("; ")})`) : partes.join("; ");
}

// A note is plain text in an attribute. These two signs say where its italics start and end; `trozosNota` (tree.ts) reads them.
const aNota = (html: string) => textoDe(html.replace(/<em>/g, "\u0002").replace(/<\/em>/g, "\u0003"));
function resolverTexto(html: string, u: Unidad): string {
  const notas = ESTILOS[u.estilo].sistema === "notas", ingles = /^en\b/i.test(u.lang);
  return html.replace(GRUPO, (todo, grupo: string, en: number) => {
    const antes = html.slice(0, en), sigue = html[en + todo.length] ?? "", texto = decir(citasDe(grupo), u);
    if (notas) return `<span data-pie="${encodeURIComponent(aNota(texto) + (/[.!?…]\u0003?$/.test(aNota(texto)) ? "" : "."))}"></span>${/[\p{L}\p{N}]/u.test(sigue) ? " " : ""}`;
    // In a text that is already in italics, a title goes in roman type.
    const cursiva = (antes.match(/<(?:em|i)\b/g)?.length ?? 0) > (antes.match(/<\/(?:em|i)>/g)?.length ?? 0);
    return `${/(?:^|<(?:p|h\d|li|td|th|blockquote|br)\b[^>]*>|[(\[¿¡«“]|\s)$/.test(antes) ? "" : " "}${cursiva ? texto.replace(/<(\/?)em>/g, (_, c) => (c ? "<em>" : "</em>")) : texto}${/[\p{L}\p{N}]/u.test(sigue) ? " " : ""}`;
  }).replace(/(<span data-pie="[^"]*"><\/span>)((?:<\/(?:em|i|strong|b|u|s)>)*)([.,;:]?[”"’]?)/g, (m, nota, cierra, signo) => (notas && ingles && signo ? cierra + signo + nota : m)); // in English, the call goes after the sign
}

const lista = (u: Unidad) => referencias(u.fuentes, u.estilo, u.lang).map((r) => `<p data-ref="">${r}</p>`).join("");
const titulo = (u: Unidad) => ESTILOS[u.estilo].lista[/^(es|ca|gl|eu|ast)\b/i.test(u.lang) ? 0 : 1];

// The chapters and the parts of `n` that are not in another book: they share one list, that goes after the last one of them.
const aparte = (n: Node) => esObra(n.kind) || esContenedor(n.kind);
const suyosDe = (n: Node) => n.children.filter((c) => !aparte(c));

// The work with the citations as text and its bibliography. The same object if there are no citations.
// `conLista`: false for a copy that does not need the bibliography.
// shortcut: a script gets the text of its citations, but no bibliography. Add it if a user cites sources in a script.
export function resolverCitas(obra: Node, ext: Record<string, any> | undefined, lang: string, conLista = true): Node {
  if (!citadasDe(obra).length) return obra;
  const { estilo, lugar } = leerAjustes(ext), todas = mapaDe(ext), nueva = (ids: string[]) => unidad(ids, todas, estilo, lang || "es");
  const texto = (n: Node, u: Unidad, conSuya: boolean): Node => {
    if (!citadasEn(n).length) return n;
    const content = resolverTexto(htmlFinal(n.content), u);
    return { ...n, content: content + (conSuya && conLista && u.fuentes.length ? `<h2>${titulo(u)}</h2>${lista(u)}` : "") };
  };
  const bajar = (n: Node, u: Unidad | null, guion: boolean): Node => ({ ...(conTexto(n.kind) ? texto(n, u ?? nueva(citadasEn(n)), !u && !guion) : n), children: n.children.map((c) => bajar(c, u, guion)) });
  const ir = (n: Node): Node => {
    if (conTexto(n.kind)) return bajar(n, null, false);
    const guion = n.kind === "script", suyos = suyosDe(n);
    const u = lugar === "obra" ? nueva(suyos.flatMap(citadasDe)) : null, ultimo = suyos[suyos.length - 1];
    const cierre: Node[] = u && u.fuentes.length && conLista && !guion ? [{ id: ID + n.id, kind: "chapter", title: titulo(u), content: lista(u), children: [] }] : [];
    return { ...n, children: n.children.flatMap((c) => (aparte(c) ? [ir(c)] : [bajar(c, u, guion), ...(c === ultimo ? cierre : [])])) };
  };
  return ir(obra);
}

// What the editor shows for each citation of a chapter: the text that it will have in the book. A style with notes shows the short note between brackets.
// `book` is the project: the letters (2020a) and the numbers depend on the other chapters of the same book.
export function verCitas(book: Node, capId: string, ext: Record<string, any> | undefined, lang: string): (id: string, p: string) => string {
  const { estilo, lugar } = leerAjustes(ext), todas = mapaDe(ext), e = ESTILOS[estilo];
  const grupo = (n: Node): Node[] | null => (suyosDe(n).some((c) => find(c, capId)) ? suyosDe(n) : n.children.filter(aparte).reduce<Node[] | null>((r, c) => r ?? grupo(c), null)); // the ones that share the list with this chapter
  const cap = find(book, capId), u = unidad((lugar === "obra" ? grupo(book) ?? [] : cap ? [cap] : []).flatMap(citadasDe), todas, estilo, lang || "es");
  return (id, p) => {
    if (e.sistema !== "notas") return textoDe(decir([{ id, p }], { ...u, vistas: new Set() }));
    const f = todas.get(id);
    return f ? `[${textoDe(e.corta!(f, p, { lang: u.lang }))}]` : SIN_FUENTE;
  };
}
