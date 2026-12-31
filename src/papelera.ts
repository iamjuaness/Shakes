// Papelera del proyecto (SEG-05): lo que se borra del árbol o de las fichas va a `project.ext.papelera` y se puede devolver.
// No cuenta palabras ni entra en la búsqueda o la exportación, porque no está en el libro. Shakes no la vacía sola.
// Test: node src/papelera.test.ts
import { esObjeto, sanearArbol, sanearFichas } from "./core/format/migrar.ts";
import { poner, reciprocar } from "./relations.ts";
import { en, find, insertar, lugarDe, remove, totalWords, type Card, type Node, type Project } from "./tree.ts";

export interface EnPapelera { id: string; borrado: string; padreId?: string; indice: number; nodo?: Node; ficha?: Card; entrantes?: { de: string; label: string }[] } // entrantes: the relations that the other cards had with this one

const nuevoId = () => crypto.randomUUID();
// Lo que no se entiende se deja donde está: solo no se muestra.
const vale = (x: any): x is EnPapelera => esObjeto(x) && typeof x.id === "string" && ((esObjeto(x.nodo) && typeof x.nodo.title === "string") || (esObjeto(x.ficha) && typeof x.ficha.name === "string"));
const cruda = (p: Project): unknown[] => (Array.isArray(p.ext?.papelera) ? p.ext.papelera : []);
export const leerPapelera = (p: Project): EnPapelera[] => cruda(p).filter(vale);
const con = (p: Project, papelera: unknown[]): Project => ({ ...p, ext: { ...p.ext, papelera } });
const pieza = (x: Omit<EnPapelera, "id" | "borrado">): EnPapelera => ({ id: nuevoId(), borrado: new Date().toISOString(), ...x });

// Añade nodos que ya salieron del árbol (deshacer) y quita de la papelera los que han vuelto a él.
export function cuadrar(p: Project, caidos: { nodo: Node; padreId?: string; indice: number }[]): Project {
  const quedan = cruda(p).filter((x) => !vale(x) || !x.nodo || !find(p.book, x.nodo.id)), nuevos = caidos.filter((c) => totalWords(c.nodo)).map(pieza);
  return nuevos.length || quedan.length !== cruda(p).length ? con(p, [...nuevos, ...quedan]) : p;
}

// Borrar la raíz la deja en blanco: cada hijo va a la papelera por separado.
export function tirar(p: Project, id: string): Project {
  const nodos = id === p.book.id ? p.book.children : [find(p.book, id)].filter((n) => !!n);
  const book: Node = id === p.book.id ? { id: p.book.id, kind: "blank", title: p.book.title, children: [] } : remove(p.book, id);
  return con({ ...p, book }, [...nodos.map((nodo) => pieza({ nodo, ...lugarDe(p.book, nodo.id)! })), ...cruda(p)]);
}
// Las demás fichas pierden su relación con la borrada; al devolverla se rehacen. The piece keeps them: the label can be one of the user.
export function tirarFicha(p: Project, id: string): Project {
  const indice = p.cards.findIndex((c) => c.id === id);
  if (indice < 0) return p;
  const cards = p.cards.filter((c) => c.id !== id).map((c) => (c.links?.some((l) => l.to === id) ? { ...c, links: c.links.filter((l) => l.to !== id) } : c));
  const entrantes = p.cards.flatMap((c) => (c.id === id ? [] : (c.links ?? []).filter((l) => l.to === id).map((l) => ({ de: c.id, label: l.label }))));
  return con({ ...p, cards }, [pieza({ ficha: p.cards[indice], indice, ...(entrantes.length ? { entrantes } : {}) }), ...cruda(p)]);
}

export function devolver(p: Project, id: string): Project {
  const x = leerPapelera(p).find((y) => y.id === id);
  if (!x) return p;
  const q = con(p, cruda(p).filter((y) => y !== x));
  if (x.ficha) {
    const [f] = sanearFichas([x.ficha], nuevoId), ficha = { ...f, id: p.cards.some((c) => c.id === f.id) ? nuevoId() : f.id };
    const ids = new Set(p.cards.map((c) => c.id)), propias = ficha.links ?? [];
    const entrantes = (Array.isArray(x.entrantes) ? x.entrantes : []).filter((e) => typeof e?.de === "string" && typeof e.label === "string");
    // The other card can also be in the trash. Its piece gets the relation, and it comes back with it.
    const papelera = cruda(q).map((y) => {
      if (!vale(y) || !y.ficha) return y;
      const otra = y.ficha.id, suyas = propias.filter((l) => l.to === otra).map((l) => ({ de: ficha.id, label: l.label })), hacia = entrantes.filter((e) => e.de === otra);
      return suyas.length || hacia.length ? { ...y, ficha: hacia.reduce((c, e) => poner(c, ficha.id, e.label), y.ficha), entrantes: [...(Array.isArray(y.entrantes) ? y.entrantes : []), ...suyas] } : y;
    });
    const cards = p.cards.map((c) => entrantes.filter((e) => e.de === c.id).reduce((k, e) => poner(k, ficha.id, e.label), c));
    return { ...con(q, papelera), cards: reciprocar(en(cards, x.indice, ficha.links ? { ...ficha, links: propias.filter((l) => ids.has(l.to)) } : ficha)) };
  }
  // Un capítulo que ya volvió por otro camino (una versión) no se repite con el mismo id.
  const libre = (n: Node): Node => ({ ...n, id: find(p.book, n.id) ? nuevoId() : n.id, children: n.children.map(libre) });
  return { ...q, book: insertar(p.book, libre(sanearArbol(x.nodo!, nuevoId)), x.padreId, x.indice) };
}

export const vaciar = (p: Project): Project => con(p, []);
