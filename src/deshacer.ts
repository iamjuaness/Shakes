// Deshacer en el árbol (SEG-06): cada operación guarda el libro de antes y el de después (se comparten en memoria).
// Al deshacer se vuelve a la estructura de antes, pero todo lo que cambió después de la operación se queda como está ahora.
// Test: node src/deshacer.test.ts
import { find, insertar, lugarDe, type Node } from "./tree.ts";

export interface Paso { nombre: string; antes: Node; despues: Node; texto?: boolean } // texto: it moved text from one chapter to another (ESC-03)
export interface Pila { hechos: Paso[]; deshechos: Paso[] }
export const TOPE = 50;
export const pilaVacia = (): Pila => ({ hechos: [], deshechos: [] });

const campos = (n: Node): Record<string, unknown> => { const { id: _, children: __, ...x } = n; return x; };
const igualNodo = (a: Node, b: Node) => { const x = campos(a), y = campos(b); return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => x[k] === y[k]); };
export const igual = (a: Node, b: Node): boolean => a === b || (a.id === b.id && igualNodo(a, b) && a.children.length === b.children.length && a.children.every((c, i) => igual(c, b.children[i])));

// Anota una operación. Si no cambió nada, no ocupa sitio.
export const anotarPaso = (p: Pila, paso: Paso): Pila => (igual(paso.antes, paso.despues) ? p : { hechos: [...p.hechos, paso].slice(-TOPE), deshechos: [] });

const planos = (n: Node, m = new Map<string, Node>()): Map<string, Node> => { m.set(n.id, n); n.children.forEach((c) => planos(c, m)); return m; };
export interface Caido { nodo: Node; padreId?: string; indice: number }

// Lleva `actual` del estado `de` al estado `a`. null: la operación cambió un texto que se ha vuelto a tocar después, así que no se deshace.
// `caidos`: lo que la operación había creado y ahora sale del árbol. Lo que se creó o cambió más tarde nunca cae.
// `texto`: the operation moved text from one chapter to another. What goes away has no text of its own, so nothing falls; if it has new text, null.
export function aplicar(actual: Node, de: Node, a: Node, texto = false): { book: Node; caidos: Caido[] } | null {
  const A = planos(actual), D = planos(de), destino = planos(a);
  for (const [id, n] of destino) {
    const d = D.get(id), x = A.get(id);
    if (d && x && d.content !== n.content && x.content !== d.content) return null;
  }
  if (texto) for (const [id, d] of D) if (!destino.has(id) && A.has(id) && A.get(id)!.content !== d.content) return null;
  const montar = (n: Node): Node => {
    const d = D.get(n.id), x = A.get(n.id), children = n.children.map(montar);
    if (!x) return { ...n, children };
    const base = d ? campos(d) : {}, ahora = campos(x), out: Record<string, unknown> = { ...campos(n) };
    for (const k of new Set([...Object.keys(ahora), ...Object.keys(base)])) if (ahora[k] !== base[k]) out[k] = ahora[k];
    return { ...out, id: n.id, children } as Node;
  };
  let book = montar(a);
  const caidos: Caido[] = [];
  const sobrante = (n: Node, dentro: boolean) => {
    const falta = !destino.has(n.id), intacto = (x: Node): boolean => { const d = D.get(x.id); return !!d && igualNodo(d, x) && x.children.every((c) => destino.has(c.id) || intacto(c)); };
    if (falta && !dentro) {
      const lugar = lugarDe(actual, n.id) ?? { indice: 0 }, limpio = (x: Node): Node => ({ ...x, children: x.children.filter((c) => !destino.has(c.id)).map(limpio) });
      if (intacto(n)) caidos.push({ nodo: limpio(n), ...lugar });
      else { const padreId = "padreId" in lugar && find(book, lugar.padreId) ? lugar.padreId : undefined; book = insertar(book, limpio(n), padreId, lugar.indice); }
    }
    n.children.forEach((c) => sobrante(c, falta));
  };
  sobrante(actual, false);
  return { book, caidos: texto ? [] : caidos };
}
