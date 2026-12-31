// Rescatar un .shks dañado (SEG-09): recorre el texto y recupera cada nodo completo con su título y su contenido.
// Un archivo cortado conserva sus partes, y del capítulo del corte se recupera lo que llegó a escribirse.
// Nunca escribe el archivo. Test: node src/core/format/rescate.test.ts
import { CARD_TYPES, conTexto, find, scenes, totalWords, type Card, type Kind, type Node, type Project } from "../../tree.ts";
import { esObjeto, sanearProyecto } from "./migrar.ts";

const OBRAS = ["blank", "book", "script", "saga", "universe"], GRUPOS = [...OBRAS, "part", "act"];

// A damaged node can have no list of children, or a bad one.
const conHijos = (n: Node): Node => ({ ...n, children: (Array.isArray(n.children) ? n.children : []).filter(esObjeto).map((x) => conHijos(x as unknown as Node)) });
// Where a text ends: its closing quote, or the end of the file.
function finTexto(s: string, i: number): number {
  while (i < s.length && s.charCodeAt(i) !== 34) i += s.charCodeAt(i) === 92 ? 2 : 1;
  return Math.min(i, s.length);
}
// Dónde termina el objeto que empieza en `i`. -1: está cortado.
function fin(s: string, i: number): number {
  let prof = 0;
  for (let texto = false; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (texto) { if (c === 92) i++; else if (c === 34) texto = false; }
    else if (c === 34) texto = true;
    else if (c === 123) prof++;
    else if (c === 125 && --prof === 0) return i + 1;
  }
  return -1;
}
const leer = (s: string): any => { try { return JSON.parse(s); } catch { return null; } };
const esNodo = (o: any) => typeof o?.title === "string" && typeof o.kind === "string";

export interface Rescate { project: Project; capitulos: number; palabras: number }
export function rescatar(texto: string): Rescate | null {
  let raiz: Node | null = null, dentro: Node | null = null, cerrada = false; // dentro: el último grupo cortado; lo que sigue es suyo
  const cards: Card[] = [];
  const poner = (n: Node) => {
    if (cerrada || (raiz && find(raiz, n.id))) return; // el libro ya está completo, o es una versión anterior del mismo capítulo: vale la primera, que es la actual
    if (dentro) dentro.children.push(n);
    else if (OBRAS.includes(n.kind)) { raiz = n; cerrada = true; }
    else dentro = raiz = { id: crypto.randomUUID(), kind: "blank", title: "", children: [n] };
  };
  const inicio = /\{"/g;
  for (let m = inicio.exec(texto); m; m = inicio.exec(texto)) {
    const f = fin(texto, m.index), o = f > 0 ? leer(texto.slice(m.index, f)) : null;
    if (o?.borrado !== undefined || (o?.book && o.at !== undefined)) { inicio.lastIndex = f; continue; } // papelera y versiones: no son el libro
    if (o && esNodo(o) && (GRUPOS.includes(o.kind) || typeof o.content === "string")) {
      poner(conHijos(o));
      inicio.lastIndex = f;
    } else if (o && CARD_TYPES.includes(o.type) && typeof o.name === "string") {
      cards.push(o);
      inicio.lastIndex = f;
    } else if (!o && !cerrada) {
      const corte = texto.indexOf('"children":[', m.index), cabeza = corte < 0 ? null : leer(texto.slice(m.index, corte) + '"children":[]}');
      if (esNodo(cabeza) && GRUPOS.includes(cabeza.kind)) {
        if (dentro) dentro.children.push(cabeza); else raiz = cabeza;
        dentro = cabeza;
      }
    }
  }
  // El capítulo del corte: su texto acaba donde acaba el archivo, or it is complete and the cut is in the data that follow it.
  const c = texto.lastIndexOf('"content":"'), cola = c < 0 ? "" : texto.slice(c + 11, finTexto(texto, c + 11));
  if (cola) {
    // The data of the scenes come before the text: the start of the chapter is the first «{» that gives a title.
    let ini = texto.lastIndexOf('{"', c), n: any = null;
    for (let k = 0; k < 2000 && ini >= 0 && typeof n?.title !== "string"; k++, ini = ini ? texto.lastIndexOf('{"', ini - 1) : -1) n = leer(texto.slice(ini, c).replace(/,\s*$/, "") + "}");
    const html = leer('"' + cola.replace(/\\(u[\da-f]{0,3})?$/i, "") + '"');
    if (typeof n?.title === "string" && conTexto(n.kind as Kind) && html) poner({ ...n, content: html.replace(/<[^>]*$/, ""), children: [] });
  }
  if (!raiz) return null;
  const libro: Node = raiz;
  if ((libro.kind as Kind) === "blank" && !libro.title) libro.title = libro.children[0]?.title ?? "";
  const project = sanearProyecto({ book: libro, cards }, () => crypto.randomUUID());
  const capitulos = project ? scenes(project.book).length : 0;
  return project && capitulos ? { project, capitulos, palabras: totalWords(project.book) } : null;
}
