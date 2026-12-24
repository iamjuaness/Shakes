// The outline (ESC-04): one row for each scene. If a chapter has only one scene, the row shows the title, the summary, the status and the goal of
// the chapter. If not, the ones of the scene. The settings are in `project.ext.escaleta`. The page is `PanelEscaleta.tsx`.
// Test: node src/escaleta.test.ts
import type { DatosEscena } from "./escena.ts";
import { leerHistoria, nuevoBeat, type Beat, type Trama } from "./relato.ts";
import { cambiarEscena, nombreTramo, tramos, type Tramo } from "./tramos.ts";
import { STATUSES, conTexto, countWords, update, type Card, type Node, type Project, type Status } from "./tree.ts";

export const FORMAS = ["tarjetas", "tabla", "plan"] as const;
export const COLUMNAS = ["resumen", "pov", "lugar", "estado", "palabras", "meta", "fecha", "tramas"] as const; // the title is always there
export const GRUPOS = ["parte", "capitulo", "pov", "estado", "trama"] as const;
export type Forma = (typeof FORMAS)[number];
export type Columna = (typeof COLUMNAS)[number];
export type Agrupar = (typeof GRUPOS)[number];
export interface Vista { forma: Forma; columnas: Columna[]; grupo?: Agrupar }
export function leerVista(ext: Record<string, any> | undefined): Vista {
  const e = ext?.escaleta ?? {};
  return { forma: FORMAS.includes(e.forma) ? e.forma : "tarjetas", columnas: Array.isArray(e.columnas) ? COLUMNAS.filter((c) => e.columnas.includes(c)) : [...COLUMNAS], ...(GRUPOS.includes(e.grupo) ? { grupo: e.grupo } : {}) };
}

// ---------- Rows ----------
export interface Fila { id: string; capId: string; indice: number; sola: boolean; titulo: string; nombre: string; resumen: string; estado?: Status; meta?: number; palabras: number; datos: DatosEscena }
export interface Lugar { cap: Node; parte: Node; ruta: string; filas: Fila[] } // a chapter with its rows. ruta: the parts and the books that have it
const cuentas = new WeakMap<Tramo, number>(), hechas = new WeakMap<Node, Fila[]>(); // the tree is immutable: the rows of a chapter stay the same ones
export const palabrasDe = (x: Tramo) => { let n = cuentas.get(x); if (n === undefined) cuentas.set(x, (n = countWords(x.html))); return n; };
export function filasDe(cap: Node): Fila[] {
  let l = hechas.get(cap);
  if (!l) {
    const ts = tramos(cap), sola = ts.length === 1;
    hechas.set(cap, (l = ts.map((x) => {
      const d = x.datos ?? {}, suyo = sola ? { titulo: cap.title, resumen: cap.summary, estado: cap.status, meta: cap.goal } : d;
      return { id: x.id, capId: cap.id, indice: x.indice, sola, titulo: suyo.titulo ?? "", nombre: sola ? cap.title : nombreTramo(x), resumen: suyo.resumen ?? "", estado: suyo.estado, meta: suyo.meta, palabras: palabrasDe(x), datos: d };
    })));
  }
  return l;
}
export const lugares = (raiz: Node): Lugar[] => {
  const ir = (n: Node, ruta: string): Lugar[] => n.children.flatMap((c) => (conTexto(c.kind) ? [{ cap: c, parte: n, ruta, filas: filasDe(c) }] : ir(c, ruta ? `${ruta} › ${c.title}` : c.title)));
  return ir(raiz, "");
};
export type Cambio = Partial<DatosEscena>;
export function cambiarFila(raiz: Node, f: Fila, patch: Cambio): Node {
  if (!f.sola) return update(raiz, f.capId, (n) => cambiarEscena(n, patch, f.id));
  const { titulo, resumen, estado, meta, ...resto } = patch;
  return update(raiz, f.capId, (n) => ({
    ...(Object.keys(resto).length ? cambiarEscena(n, resto, f.id) : n), ...("titulo" in patch ? { title: titulo ?? "" } : {}), ...("resumen" in patch ? { summary: resumen || undefined } : {}),
    ...("estado" in patch ? { status: estado } : {}), ...("meta" in patch ? { goal: meta } : {}),
  }));
}

// ---------- Plots ----------
export interface EnTrama { trama: Trama; beats: Beat[] }
// The plots of each scene. A beat with the id of a chapter is of its first scene.
export function tramasDe(ls: Lugar[], tramas: Trama[]): Map<string, EnTrama[]> {
  const filas = ls.flatMap((l) => l.filas), ids = new Set(filas.map((f) => f.id)), de = new Map(filas.filter((f) => !f.indice).map((f) => [f.capId, f.id])), out = new Map<string, EnTrama[]>();
  for (const trama of tramas) for (const b of trama.beats) {
    const id = b.escenaId && (ids.has(b.escenaId) ? b.escenaId : de.get(b.escenaId));
    if (!id) continue;
    const l = out.get(id) ?? out.set(id, []).get(id)!, ya = l.find((x) => x.trama === trama);
    if (ya) ya.beats.push(b); else l.push({ trama, beats: [b] });
  }
  return out;
}
// Puts a scene in a plot, or takes it out. A beat with a text stays in the plot, without a scene.
export function enTrama(p: Project, f: Pick<Fila, "id" | "capId" | "indice">, tramaId: string, dentro: boolean): Project {
  const h = leerHistoria(p.ext), suyo = (b: Beat) => b.escenaId === f.id || (!f.indice && b.escenaId === f.capId);
  const tramas = h.tramas.map((x) => (x.id !== tramaId ? x : { ...x, beats: dentro ? [...x.beats, nuevoBeat("", f.id)] : x.beats.flatMap((b) => { const { escenaId: _, ...sin } = b; return !suyo(b) ? [b] : b.texto.trim() ? [sin] : []; }) }));
  return { ...p, ext: { ...p.ext, historia: { ...h, tramas } } };
}

// ---------- Filter and groups ----------
export interface Filtro { texto: string; pov: string; estado: string; etiqueta: string } // "": all; "-": the ones without it
export const SIN_FILTRO: Filtro = { texto: "", pov: "", estado: "", etiqueta: "" };
export const hayFiltro = (f: Filtro) => !!(f.texto.trim() || f.pov || f.estado || f.etiqueta);
const plano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const etiquetasDe = (cards: Card[]) => [...new Set(cards.flatMap((c) => c.etiquetas ?? []))].sort((a, b) => a.localeCompare(b));
function pasa(f: Filtro, de: Map<string, EnTrama[]>, cards: Card[]): (x: Fila, l: Lugar) => boolean {
  const por = new Map(cards.map((c) => [c.id, c])), busca = plano(f.texto.trim()), es = (v: string | undefined, q: string) => !q || (q === "-" ? !v : v === q);
  return (x, l) => {
    if (!es(x.datos.pov, f.pov) || !es(x.estado, f.estado)) return false;
    const suyas = [x.datos.pov, x.datos.lugar, ...(x.datos.presentes ?? [])].flatMap((id) => (id && por.has(id) ? [por.get(id)!] : []));
    if (f.etiqueta && !suyas.some((c) => c.etiquetas?.includes(f.etiqueta))) return false;
    const { objetivo, conflicto, resultado, notas } = x.datos;
    return !busca || plano([x.nombre, l.cap.title, x.resumen, objetivo, conflicto, resultado, notas, ...suyas.map((c) => c.name), ...(de.get(x.id) ?? []).flatMap((e) => [e.trama.nombre, ...e.beats.map((b) => b.texto)])].join("\n")).includes(busca);
  };
}
export interface Grupo { id: string; nombre: string; filas: Fila[]; cap?: Node; ruta?: string } // cap: the group is this chapter. nombre "": the ones without it
export const grupoInicial = (ls: Lugar[]): Agrupar => (ls.some((l) => l.filas.length > 1) ? "capitulo" : "parte");
export function agrupar(ls: Lugar[], por: Agrupar, f: Filtro, cards: Card[], tramas: Trama[]): Grupo[] {
  const de = tramasDe(ls, tramas), vale = pasa(f, de, cards), vistas = ls.map((l) => ({ ...l, filas: hayFiltro(f) ? l.filas.filter((x) => vale(x, l)) : l.filas })).filter((l) => l.filas.length), out: Grupo[] = [];
  if (por === "capitulo") return vistas.map((l) => ({ id: l.cap.id, nombre: l.cap.title, filas: l.filas, cap: l.cap, ruta: l.ruta }));
  if (por === "parte") {
    for (const l of vistas) { const u = out[out.length - 1]; if (u?.id === l.parte.id) u.filas.push(...l.filas); else out.push({ id: l.parte.id, nombre: l.ruta || l.parte.title, filas: [...l.filas] }); }
    return out.map((g, i) => (out.findIndex((x) => x.id === g.id) < i ? { ...g, id: `${g.id}#${i}` } : g)); // chapters of the book before and after a part
  }
  const filas = vistas.flatMap((l) => l.filas), nombres = new Map(cards.map((c) => [c.id, c.name]));
  const grupo = (id: string, nombre: string, l: Fila[]) => { if (l.length) out.push({ id, nombre, filas: l }); };
  if (por === "estado") STATUSES.forEach((s) => grupo(s, s, filas.filter((x) => x.estado === s)));
  if (por === "pov") [...new Set(filas.flatMap((x) => x.datos.pov ?? []))].forEach((id) => grupo(id, nombres.get(id) ?? id, filas.filter((x) => x.datos.pov === id)));
  if (por === "trama") tramas.forEach((x) => grupo(x.id, x.nombre, filas.filter((y) => de.get(y.id)?.some((e) => e.trama === x))));
  grupo("-", "", filas.filter((x) => (por === "estado" ? !x.estado : por === "pov" ? !x.datos.pov : !de.has(x.id))));
  return out;
}
// The order on the page is the order of the manuscript only then.
export const sePuedeOrdenar = (por: Agrupar, f: Filtro) => !hayFiltro(f) && (por === "parte" || por === "capitulo");
