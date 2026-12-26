// The scenes of a chapter (ESC-01). A chapter is one text, and each cut `<hr data-escena="id">` starts the scene with that id.
// The first scene uses the id of the chapter, unless `Node.inicial` gives another one. A page break (`data-salto`) is not a cut.
// Test: node src/tramos.test.ts
import { cambiar, type DatosEscena } from "./escena.ts";
import { textoDe } from "./texto.ts";
import { scenes, type Node } from "./tree.ts";

export interface Tramo { capId: string; id: string; indice: number; html: string; corte: string; datos?: DatosEscena } // corte: the cut before it, "" for the first one

const CORTE = /<hr\b(?![^>]* data-salto)[^>]*>/gi;
export const idDe = (hr: string) => hr.match(/ data-escena="([^"]+)"/)?.[1];
const BORRADO = / data-rp="[^"]*\bdel:/; // a cut that the revision deleted
export const primera = (cap: Pick<Node, "id" | "inicial">) => cap.inicial || cap.id;

// Each cut gets an id, and no id is there two times. The new id comes from the chapter and from its position. Thus a chapter that nobody
// opened gives the same ids each time, and the migration of two copies of it gives the same result. The same string if nothing is missing.
export function conIds(html: string, cap: Pick<Node, "id" | "inicial">): string {
  if (!/<hr\b/i.test(html)) return html;
  const base = cap.id.replace(/["&<>]/g, ""), usados = new Set([primera(cap), ...[...html.matchAll(CORTE)].map((m) => idDe(m[0]))]), vistos = new Set([primera(cap)]);
  let n = 0;
  return html.replace(CORTE, (hr) => {
    let id = idDe(hr);
    if (id && !vistos.has(id)) { vistos.add(id); return hr; }
    do id = `${base}~${++n}`; while (usados.has(id));
    vistos.add(id);
    return hr.replace(/ data-escena="[^"]*"/, "").replace(/^<hr/i, `<hr data-escena="${id}"`);
  });
}

const vistos = new WeakMap<Node, Tramo[]>(); // the tree is immutable: the scenes of a node never change
export function tramos(cap: Node): Tramo[] {
  const hechos = vistos.get(cap);
  if (hechos) return hechos;
  const html = conIds(cap.content ?? "", cap), out: Tramo[] = [];
  let id = primera(cap), desde = 0, corte = "";
  const cerrar = (hasta: number) => { const datos = cap.escenas?.[id]; out.push({ capId: cap.id, id, indice: out.length, corte, html: html.slice(desde, hasta), ...(datos ? { datos } : {}) }); };
  for (const m of html.matchAll(CORTE)) {
    if (BORRADO.test(m[0])) continue;
    cerrar(m.index!);
    id = idDe(m[0])!;
    corte = m[0];
    desde = m.index! + m[0].length;
  }
  cerrar(html.length);
  vistos.set(cap, out);
  return out;
}

export const tramosDe = (raiz: Node): Tramo[] => scenes(raiz).flatMap((s) => tramos(s.scene));
// Finds a scene in the book. A chapter id gives its first scene.
export const tramoDe = (raiz: Node, id: string): Tramo | undefined => { const ts = tramosDe(raiz); return ts.find((x) => x.id === id) ?? ts.find((x) => x.capId === id); };

// The name of a scene in a list: its title, or its first words.
export function nombreTramo(x: Tramo): string {
  const texto = textoDe(x.html.slice(0, 600)).replace(/<[^>]*$/, "").trim().replace(/\s+/g, " "), inicio = texto.split(" ").slice(0, 7).join(" ").slice(0, 60);
  return x.datos?.titulo?.trim() || (inicio ? (inicio === texto ? texto : inicio.replace(/[.,;:…]+$/, "") + "…") : `* * * ${x.indice + 1}`);
}
// The name of a scene outside its chapter: «Capítulo 1», or «Capítulo 1 · La llegada» if the chapter has more than one.
export const nombreCompleto = (cap: Node, x: Tramo) => (tramos(cap).length > 1 ? `${cap.title} · ${nombreTramo(x)}` : cap.title);

// All the scenes of a book for a list or a selector. A chapter with one scene has only its title.
export interface EnLista extends Tramo { titulo: string }
export const listaEscenas = (raiz: Node): EnLista[] => scenes(raiz).flatMap(({ scene }) => tramos(scene).map((x) => ({ ...x, titulo: nombreCompleto(scene, x) })));
// The ids of all the cuts of a chapter, also of the ones that the revision deleted: a rejected change brings them back with their data.
export const idsDeEscenas = (cap: Pick<Node, "id" | "inicial">, html: string) => new Set([primera(cap), ...[...html.matchAll(CORTE)].map((m) => idDe(m[0]))]);

export const datosDe = (cap: Node, id = primera(cap)): DatosEscena | undefined => cap.escenas?.[id];
// Changes the data of a scene. What is empty goes away: a scene without data is not in `escenas`, and a chapter without scenes does not have it.
export function cambiarEscena(cap: Node, patch: Partial<DatosEscena>, id = primera(cap)): Node {
  const { [id]: _, ...otras } = cap.escenas ?? {}, d = cambiar(datosDe(cap, id), patch), { escenas: __, ...resto } = cap;
  const escenas = d ? { ...otras, [id]: d } : otras;
  return Object.keys(escenas).length ? { ...resto, escenas } : resto;
}
