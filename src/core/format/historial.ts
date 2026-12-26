// Historial de versiones sin texto repetido (SEG-07): cada texto se guarda una vez y las versiones lo citan por su número.
// Test: node src/core/format/historial.test.ts
import { t } from "../../i18n.ts";
import type { Card, Node, Version } from "../../tree.ts";

type NodoGuardado = Omit<Node, "content" | "children"> & { content?: number; children: NodoGuardado[] };
type FichaGuardada = Omit<Card, "imagen"> & { imagen?: string | number }; // the image of a card is the biggest thing in it: it is in `textos` too
export type VersionGuardada = Omit<Version, "book" | "cards"> & { book: NodoGuardado; cards: FichaGuardada[] };
export interface Historial { formato: 1; textos: string[]; versiones: VersionGuardada[] }

export function empaquetar(versions: Version[]): Historial {
  const textos: string[] = [], numero = new Map<string, number>();
  const cita = (s: string) => { let i = numero.get(s); if (i === undefined) numero.set(s, (i = textos.push(s) - 1)); return i; };
  const nodo = ({ content, children, ...n }: Node): NodoGuardado => ({ ...n, ...(content === undefined ? {} : { content: cita(content) }), children: children.map(nodo) });
  return { formato: 1, textos, versiones: versions.map((v) => ({ ...v, book: nodo(v.book), ...(v.cards?.some((c) => c.imagen) ? { cards: v.cards.map((c) => (c.imagen ? { ...c, imagen: cita(c.imagen) } : c)) } : {}) })) };
}

// Lee también la lista de la 2.x. Un formato desconocido lanza: devolver «sin versiones» haría que el próximo guardado las borrara.
export function desempaquetar(x: any): Version[] {
  if (x === undefined || x === null) return [];
  if (Array.isArray(x)) return x;
  if (x.formato !== 1 || !Array.isArray(x.textos) || !Array.isArray(x.versiones)) throw new Error(t("arc.historial"));
  const nodo = ({ content, children, ...n }: NodoGuardado): Node => ({ ...n, ...(content === undefined ? {} : { content: x.textos[content] ?? "" }), children: (children ?? []).map(nodo) });
  const ficha = (c: FichaGuardada) => (typeof c?.imagen === "number" ? { ...c, imagen: x.textos[c.imagen] } : c) as Card;
  return x.versiones.map((v: VersionGuardada) => ({ ...v, book: nodo(v.book), ...(Array.isArray(v.cards) ? { cards: v.cards.map(ficha) } : {}) }) as Version);
}

// Une dos historiales por el id de cada versión, de la más nueva a la más vieja. Devuelve `propias` si no hay nada nuevo.
export function unir(propias: Version[], otras: Version[]): Version[] {
  const ids = new Set(propias.map((v) => v.id)), nuevas = otras.filter((v) => !ids.has(v.id));
  return nuevas.length ? [...propias, ...nuevas].sort((a, b) => b.at.localeCompare(a.at)) : propias;
}
