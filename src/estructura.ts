// The operations on the structure of the manuscript (ESC-03). The tree is immutable: each operation gives a new one, or the same one if it is not possible.
// A scene that moves keeps its id and its data, so the plots and the events that point at it stay correct. A copy gets new ids.
// Test: node src/estructura.test.ts
import { anclado } from "./anclas.ts";
import { limpiar, type DatosEscena } from "./escena.ts";
import { t } from "./i18n.ts";
import { htmlFinal, textoDe } from "./texto.ts";
import { conIds, idDe, idsDeEscenas, primera, tramos, tramosDe, type Tramo } from "./tramos.ts";
import { ACEPTA, conTexto, en, etiqueta, find, formatoDe, insertar, lugarDe, newNode, remove, scenes, shift, update, type Kind, type Node, type Project, type Status } from "./tree.ts";

const nuevoId = () => crypto.randomUUID() as string;

// ---------- Nodes ----------
export interface Destino { padreId: string; indice: number }
export type Zona = "antes" | "dentro" | "despues";
// The chosen nodes in the order of the book. A node inside another chosen one goes with it.
export function elegidos(root: Node, ids: readonly string[]): Node[] {
  const s = new Set(ids), ir = (n: Node): Node[] => n.children.flatMap((c) => (s.has(c.id) ? [c] : ir(c)));
  return ir(root);
}
// The place of the nodes if the user drops them on another one. null: they cannot go there.
export function destinoDe(root: Node, ids: readonly string[], sobre: string, zona: Zona): Destino | null {
  const nodos = elegidos(root, ids), n = find(root, sobre), lugar = lugarDe(root, sobre), cabe = (p?: Node) => !!p && nodos.every((x) => ACEPTA[p.kind].includes(x.kind));
  if (!n || !nodos.length || nodos.some((x) => find(x, sobre))) return null;
  if (zona === "dentro") return cabe(n) ? { padreId: n.id, indice: n.children.length } : null;
  return lugar && cabe(find(root, lugar.padreId)) ? { padreId: lugar.padreId, indice: lugar.indice + (zona === "despues" ? 1 : 0) } : null;
}
export function moverVarios(root: Node, ids: readonly string[], { padreId, indice }: Destino): Node {
  const nodos = elegidos(root, ids), padre = find(root, padreId);
  if (!padre || !nodos.length || nodos.some((x) => find(x, padreId) || !ACEPTA[padre.kind].includes(x.kind))) return root;
  const antes = padre.children.slice(0, indice).filter((c) => nodos.includes(c)).length; // these leave their place: the target moves back
  return nodos.reduce((r, x, i) => insertar(r, x, padreId, indice - antes + i), nodos.reduce((r, x) => remove(r, x.id), root));
}
// One place up or down. If the first one is at the edge, the ones behind it do not jump over it.
export function desplazar(root: Node, ids: readonly string[], dir: -1 | 1): Node {
  const nodos = elegidos(root, ids), quietos = new Set<string>();
  return (dir < 0 ? nodos : nodos.reverse()).reduce((r, { id }) => {
    const l = lugarDe(r, id)!, vecino = find(r, l.padreId)!.children[l.indice + dir];
    if (vecino && !quietos.has(vecino.id)) return shift(r, id, dir);
    quietos.add(id);
    return r;
  }, root);
}
// Where «+» puts a new piece: after the chosen one, or after the part that has it. If the chosen one is not in that container, at the end.
export function sitioNuevo(root: Node, contenedor: string, elegido: string, kind: Kind): Destino {
  const c = find(root, contenedor)!;
  for (let id = elegido; id !== contenedor; ) {
    const l = lugarDe(root, id), padre = l && find(c, l.padreId);
    if (!l || !padre) break;
    if (ACEPTA[padre.kind].includes(kind)) return { padreId: padre.id, indice: l.indice + 1 };
    id = padre.id;
  }
  return { padreId: contenedor, indice: c.children.length };
}
export function crear(root: Node, { padreId, indice }: Destino, kind: Kind): [Node, Node] {
  const n = newNode(kind, find(root, padreId)!.children.length + 1, formatoDe(root, padreId));
  return [insertar(root, n, padreId, indice), n];
}

// The copy has the final text: the changes to review and the comments stay in the first one.
export function duplicar(root: Node, id: string): [Node, Node | null] { // `duplicarPieza` also copies what the writer decided
  const n = find(root, id), l = lugarDe(root, id);
  if (!n || !l) return [root, null];
  const copia = (x: Node): Node => {
    const { inicial: _, escenas, ...base } = x, suyo = nuevoId(), ids = new Map([[primera(x), suyo]]);
    if (x.content !== undefined) base.content = htmlFinal(conIds(x.content, x), true).replace(/(<hr\b[^>]* data-escena=")([^"]+)/gi, (_, a: string, e: string) => { ids.set(e, nuevoId()); return a + ids.get(e); });
    const datos = Object.entries(escenas ?? {}).flatMap(([k, d]) => (ids.has(k) ? [[ids.get(k)!, d]] : []));
    return { ...base, id: suyo, ...(datos.length ? { escenas: Object.fromEntries(datos) } : {}), children: x.children.map(copia) };
  };
  const c = { ...copia(n), title: t("tree.copia", { t: n.title }) };
  return [insertar(root, c, l.padreId, l.indice + 1), c];
}

// ---------- Chapters ----------
const CORTE = `<hr\\b(?![^>]* data-(?:salto|rp="[^"]*\\bdel:))[^>]*>`, AL_FINAL = new RegExp(CORTE + "$", "i"), AL_INICIO = new RegExp("^" + CORTE, "i");
const conDatos = (n: Node, escenas: Record<string, DatosEscena | undefined>): Node => {
  const { escenas: _, ...base } = n, llenas = Object.entries(escenas).flatMap(([k, d]) => { const x = d && limpiar(d); return x ? [[k, x]] : []; });
  return llenas.length ? { ...base, escenas: Object.fromEntries(llenas) } : base;
};
// Divides a chapter in two. `antes` and `despues` are its text before and after the cursor. In the middle of a scene, the second half is a new
// scene with the same point of view, place, people and date. Next to a cut, the new chapter starts with that scene, and its title and its summary go up to the chapter.
export function dividir(root: Node, id: string, antes: string, despues: string): [Node, Node | null] {
  const cap = find(root, id), l = lugarDe(root, id);
  if (!cap || !l || !conTexto(cap.kind)) return [root, null];
  const corte = antes.match(AL_FINAL)?.[0] ?? despues.match(AL_INICIO)?.[0], suya = corte && idDe(corte);
  if (antes.match(AL_FINAL)) antes = antes.replace(AL_FINAL, ""); else despues = despues.replace(AL_INICIO, "");
  const primero: Node = { ...cap, content: antes }, ultima = tramos(primero).pop()!, base = newNode(cap.kind, find(root, l.padreId)!.children.length + 1, formatoDe(root, id));
  const nuevo: Node = { ...base, content: despues, ...(cap.status ? { status: cap.status } : {}), ...(suya ? { inicial: suya } : {}) };
  const aqui = idsDeEscenas(cap, antes), alli = idsDeEscenas(nuevo, despues), partes = (ids: Set<string | undefined>) => Object.fromEntries(Object.entries(cap.escenas ?? {}).filter(([k]) => ids.has(k)));
  const { pov, lugar, presentes, fecha } = ultima.datos ?? {}, escenas: Record<string, DatosEscena | undefined> = suya ? partes(alli) : { ...partes(alli), [base.id]: { pov, lugar, presentes, fecha } };
  if (suya && escenas[suya] && tramos(nuevo).length === 1) {
    const { titulo, resumen, estado, meta, ...resto } = escenas[suya];
    Object.assign(nuevo, titulo && { title: titulo }, resumen && { summary: resumen }, estado && { status: estado }, meta && { goal: meta });
    escenas[suya] = resto;
  }
  const n = conDatos(nuevo, escenas);
  return [insertar(update(root, id, () => conDatos(primero, partes(aqui))), n, l.padreId, l.indice + 1), n];
}

export function siguiente(root: Node, id: string): Node | undefined {
  const l = lugarDe(root, id), n = l && find(root, l.padreId)!.children[l.indice + 1];
  return n && conTexto(n.kind) && conTexto(find(root, id)!.kind) ? n : undefined;
}
const AVANCE: Record<Status, number> = { draft: 0, revised: 1, final: 2 };
// Joins a chapter with the next one of the same part, with a cut between them. What each chapter said about itself goes down to its scene, if it had only one.
export function unir(root: Node, id: string): Node {
  const a = find(root, id), b = siguiente(root, id);
  if (!a || !b) return root;
  const propio = !b.title.trim() || new RegExp(`^${etiqueta(b.kind, formatoDe(root, id))} \\d+$`).test(b.title) ? undefined : b.title; // «Capítulo 3» says nothing about a scene
  const datos = (c: Node, titulo?: string): DatosEscena => ({ titulo, ...(tramos(c).length > 1 ? {} : { resumen: c.summary, estado: c.status, meta: c.goal }), ...c.escenas?.[primera(c)] });
  const status = [a.status, b.status].filter((x): x is Status => !!x).sort((x, y) => AVANCE[x] - AVANCE[y])[0], summary = [a.summary, b.summary].filter((x) => x?.trim()).join("\n");
  const { status: _, summary: __, goal: ___, ...base } = a, goal = (a.goal ?? 0) + (b.goal ?? 0), l = [...tramos(a), ...tramos(b)].filter((x) => !vacia(x));
  const n = { ...base, ...(status ? { status } : {}), ...(summary ? { summary } : {}), ...(goal ? { goal } : {}) };
  return update(remove(root, b.id), a.id, () => montar(n, l.length ? l : tramos(a).slice(0, 1), { ...a.escenas, ...b.escenas, [primera(a)]: datos(a), [primera(b)]: datos(b, propio) }));
}

// ---------- Scenes ----------
const tramo = (root: Node, id: string) => tramosDe(root).find((x) => x.id === id);
// A scene that the user did not start: it goes away when its chapter gets another one.
const vacia = (x: Tramo) => !x.datos && !/<(?!\/?(?:p|br)\b)/i.test(x.html) && !textoDe(x.html).trim();
// A chapter with other scenes. Without one, it keeps an empty scene, and that scene has a new id: the old id left with its scene.
const montar = (cap: Node, l: Tramo[], escenas: Record<string, DatosEscena | undefined>): Node => {
  const { inicial: _, ...base } = cap, id = l[0]?.id ?? nuevoId();
  return conDatos({ ...base, ...(id !== cap.id ? { inicial: id } : {}), content: l.map((x, i) => (i ? x.corte || `<hr data-escena="${x.id}">` : "") + x.html).join("") }, escenas);
};
// Moves a scene to a place of a chapter. `indice` is a place between the scenes that the chapter has now.
export function moverTramo(root: Node, id: string, capId: string, indice: number): Node {
  const x = tramo(root, id), destino = find(root, capId);
  if (!x || !destino || !conTexto(destino.kind)) return root;
  const origen = find(root, x.capId)!, quedan = tramos(origen).filter((y) => y !== x);
  if (origen === destino) {
    const i = Math.min(indice, tramos(origen).length) - (x.indice < indice ? 1 : 0);
    return i === x.indice ? root : update(root, capId, () => montar(origen, en(quedan, i, x), origen.escenas ?? {}));
  }
  const { [id]: suyos, ...otros } = origen.escenas ?? {};
  return update(update(root, origen.id, () => montar(origen, quedan, otros)), capId, () => montar(destino, en(tramos(destino).filter((y) => !vacia(y)), indice, x), { ...destino.escenas, [id]: suyos }));
}
// One place up or down. After the last scene of a chapter comes the next chapter.
export function pasoTramo(root: Node, id: string, dir: -1 | 1): Node {
  const x = tramo(root, id);
  if (!x) return root;
  const caps = scenes(root).map((s) => s.scene), i = caps.findIndex((c) => c.id === x.capId), j = x.indice + dir;
  if (j >= 0 && j < tramos(caps[i]).length) return moverTramo(root, id, x.capId, dir > 0 ? j + 1 : j);
  return caps[i + dir] ? moverTramo(root, id, caps[i + dir].id, dir < 0 ? Infinity : 0) : root;
}
// A row of the outline: a chapter with one scene moves as a chapter, and not into the chapter next to it.
const sola = (root: Node, x: Tramo) => tramos(find(root, x.capId)!).length === 1;
export function moverFila(root: Node, id: string, sobre: string, despues: boolean): Node {
  const a = tramo(root, id), b = tramo(root, sobre);
  if (!a || !b || a === b) return root;
  if (!sola(root, a)) return moverTramo(root, id, b.capId, b.indice + (despues ? 1 : 0));
  const d = destinoDe(root, [a.capId], b.capId, b.indice || despues ? "despues" : "antes");
  return d ? moverVarios(root, [a.capId], d) : root;
}
export function pasoFila(root: Node, id: string, dir: -1 | 1): Node {
  const x = tramo(root, id);
  if (!x) return root;
  if (!sola(root, x)) return pasoTramo(root, id, dir);
  const r = shift(root, x.capId, dir), caps = scenes(root).map((s) => s.scene.id), vecino = caps[caps.indexOf(x.capId) + dir];
  if (r !== root || !vecino) return r;
  const d = destinoDe(root, [x.capId], vecino, dir < 0 ? "despues" : "antes"); // the edge of a part: the next one
  return d ? moverVarios(root, [x.capId], d) : root;
}

// ---------- What follows the text ----------
// A comment belongs to the chapter that has its anchor. An operation can move that text, and so can undo.
export function seguirAnclas(p: Project): Project {
  const cs: unknown = p.ext?.comentarios;
  if (!Array.isArray(cs) || !cs.length) return p;
  const caps = scenes(p.book).map((s) => s.scene), por = new Map(caps.map((c) => [c.id, c]));
  const l = cs.map((c) => {
    if (typeof c?.id !== "string" || anclado(por.get(c.cap)?.content, c.id)) return c;
    const cap = caps.find((x) => anclado(x.content, c.id));
    return cap ? { ...c, cap: cap.id } : c;
  });
  return l.every((c, i) => c === cs[i]) ? p : { ...p, ext: { ...p.ext, comentarios: l } };
}
// What the writer decided about the text of a chapter is also good for the chapter that gets that text: the names that are not a mention, and
// the findings that the review ignores.
export function heredar(p: Project, de: string, a: string): Project {
  const { menciones, editorial } = p.ext ?? {}, m = Object.entries(menciones ?? {}).filter(([k]) => k.startsWith(de + "|")).map(([k, v]) => [a + k.slice(de.length), v]);
  const ign: string[] = Array.isArray(editorial?.ignorados) ? editorial.ignorados : [], mas = ign.filter((k) => typeof k === "string" && (k.includes(`:${de}:`) || k.startsWith(de + "|"))).map((k) => k.replace(de, a));
  if (!m.length && !mas.length) return p;
  return { ...p, ext: { ...p.ext, ...(m.length ? { menciones: { ...Object.fromEntries(m), ...menciones } } : {}), ...(mas.length ? { editorial: { ...editorial, ignorados: [...new Set([...ign, ...mas])] } } : {}) } };
}
export function duplicarPieza(p: Project, id: string): [Project, Node | null] {
  const [book, copia] = duplicar(p.book, id);
  if (!copia) return [p, null];
  const caps = (n: Node) => (conTexto(n.kind) ? [n] : scenes(n).map((s) => s.scene)), suyos = caps(copia);
  return [caps(find(p.book, id)!).reduce((q, c, i) => heredar(q, c.id, suyos[i].id), { ...p, book }), copia];
}
// A chapter goes away and its text stays in another one: its comments without an anchor go there, and what points at it now points at its first scene.
export function unirCapitulos(p: Project, id: string): Project {
  const b = siguiente(p.book, id);
  if (!b) return p;
  const a = primera(b), h = p.ext?.historia, apunta = <T extends { escenaId?: string }>(l?: T[]) => l?.map((x) => (x?.escenaId === b.id ? { ...x, escenaId: a } : x)), q = heredar({ ...p, book: unir(p.book, id) }, b.id, id);
  const historia = h && a !== b.id ? { ...h, eventos: apunta(h.eventos), conocimiento: apunta(h.conocimiento), tramas: h.tramas?.map((x: any) => ({ ...x, beats: apunta(x?.beats) })) } : h;
  const comentarios = Array.isArray(p.ext?.comentarios) ? p.ext.comentarios.map((c: any) => (c?.cap === b.id ? { ...c, cap: id } : c)) : undefined;
  return { ...q, ext: { ...q.ext, ...(historia ? { historia } : {}), ...(comentarios ? { comentarios } : {}) } };
}
