// Rescatar un .shks dañado (SEG-09): recorre el texto y recupera cada nodo completo con su título y su contenido.
// Un archivo cortado conserva sus partes, y del capítulo del corte se recupera lo que llegó a escribirse.
// Nunca escribe el archivo. Test: node src/core/format/rescate.test.ts
import { CARD_TYPES, conTexto, find, scenes, totalWords, type Card, type Kind, type Node, type Project } from "../../tree.ts";
import { sanearProyecto } from "./migrar.ts";

const OBRAS = ["blank", "book", "script", "saga", "universe"], GRUPOS = [...OBRAS, "part", "act"];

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
      poner(o);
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
  // El capítulo del corte: su texto acaba donde acaba el archivo.
  const c = texto.lastIndexOf('"content":"'), ini = texto.lastIndexOf('{"', c), cola = c < 0 ? null : texto.slice(c + 11);
  if (cola && ini >= 0 && !/(?<!\\)(?:\\\\)*"/.test(cola)) {
    const n = leer(texto.slice(ini, c).replace(/,\s*$/, "") + "}"), html = leer('"' + cola.replace(/\\(u[\da-f]{0,3})?$/i, "") + '"');
    if (typeof n?.title === "string" && conTexto(n.kind as Kind) && html) poner({ ...n, content: html.replace(/<[^>]*$/, ""), children: [] });
  }
  if (!raiz) return null;
  const libro: Node = raiz;
  if ((libro.kind as Kind) === "blank" && !libro.title) libro.title = libro.children[0]?.title ?? "";
  const project = sanearProyecto({ book: libro, cards }, () => crypto.randomUUID());
  const capitulos = project ? scenes(project.book).length : 0;
  return project && capitulos ? { project, capitulos, palabras: totalWords(project.book) } : null;
}
