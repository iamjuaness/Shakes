// Datos de Story Intelligence (STO-05, 06, 07): tramas, acontecimientos y matriz de conocimiento. Viven en `project.ext.historia`.
// Todo se refiere a escenas y fichas por id. Test: node src/historia.test.ts
import { sanearFecha, type FechaMundo } from "./fecha.ts";
export const FASES = ["planteamiento", "giro", "climax", "resolucion"] as const;
export type Fase = (typeof FASES)[number];
export interface Beat { id: string; texto: string; escenaId?: string; fase?: Fase }
export interface Trama { id: string; nombre: string; abierta: boolean; beats: Beat[]; color?: string; tipo?: "principal" | "subtrama"; desc?: string; fichas?: string[] } // fichas: the characters that it moves
export interface Acontecimiento { id: string; titulo: string; fecha?: FechaMundo; escenaId?: string; fichas: string[] }
export const SABER = ["conoce", "desconoce", "sospecha", "oculta", "malinterpreta"] as const;
export type Saber = (typeof SABER)[number];
export interface Conocimiento { id: string; personajeId: string; acontecimientoId: string; saber: Saber; escenaId?: string }
export interface Historia { tramas: Trama[]; eventos: Acontecimiento[]; conocimiento: Conocimiento[]; hallazgos: Record<string, EstadoHallazgo> }
export type EstadoHallazgo = "ignorado" | "pospuesto" | "resuelto";

export const vacia = (): Historia => ({ tramas: [], eventos: [], conocimiento: [], hallazgos: {} });

// Lectura tolerante: lo dañado se descarta, nunca lanza.
export function leerHistoria(ext: Record<string, any> | undefined): Historia {
  const h = ext?.historia;
  const lista = <T,>(x: unknown, ok: (v: any) => boolean): T[] => (Array.isArray(x) ? x.filter((v) => v && typeof v === "object" && ok(v)) : []);
  return {
    tramas: lista<Trama>(h?.tramas, (t) => typeof t.id === "string" && typeof t.nombre === "string").map((t) => ({ ...t, abierta: t.abierta !== false, beats: lista<Beat>(t.beats, (b) => typeof b.id === "string" && typeof b.texto === "string"), ...(t.fichas && !Array.isArray(t.fichas) ? { fichas: [] } : {}) })),
    eventos: lista<Acontecimiento>(h?.eventos, (e) => typeof e.id === "string" && typeof e.titulo === "string").map(({ fecha, ...e }) => ({ ...e, ...(sanearFecha(fecha) ? { fecha: sanearFecha(fecha) } : {}), fichas: Array.isArray(e.fichas) ? e.fichas.filter((x: unknown) => typeof x === "string") : [] })),
    conocimiento: lista<Conocimiento>(h?.conocimiento, (k) => typeof k.id === "string" && SABER.includes(k.saber)),
    hallazgos: h?.hallazgos && typeof h.hallazgos === "object" ? h.hallazgos : {},
  };
}

const nuevoId = () => crypto.randomUUID();
export const nuevaTrama = (nombre: string): Trama => ({ id: nuevoId(), nombre: nombre.trim(), abierta: true, beats: [] });
export const nuevoBeat = (texto: string, escenaId?: string): Beat => ({ id: nuevoId(), texto: texto.trim(), ...(escenaId ? { escenaId } : {}) });
export const nuevoAcontecimiento = (titulo: string): Acontecimiento => ({ id: nuevoId(), titulo: titulo.trim(), fichas: [] });

// ---------- What a plot needs ----------
export const HUECO = 3; // capítulos seguidos sin avanzar que merecen aviso
export type Aviso = { tipo: "vacia" } | { tipo: "sinResolver" } | { tipo: "tras" } | { tipo: "hueco"; de: number; a: number } | { tipo: "abandonada"; de: number };
// `cap`: the chapter of a beat, by its position, or undefined if it has no scene. A plot that the author closed is solved.
export function revisarTrama(t: Trama, cap: (b: Beat) => number | undefined, total: number): Aviso[] {
  const m = t.beats.flatMap((b) => { const i = cap(b); return i === undefined ? [] : [{ i, fase: b.fase }]; }).sort((a, b) => a.i - b.i);
  if (!m.length) return [{ tipo: "vacia" }];
  const out: Aviso[] = m.slice(1).flatMap((x, k): Aviso[] => (x.i - m[k].i - 1 >= HUECO ? [{ tipo: "hueco", de: m[k].i + 1, a: x.i - 1 }] : []));
  const ultimo = m[m.length - 1].i, fin = m.find((x) => x.fase === "resolucion");
  if (fin) { if (ultimo > fin.i) out.push({ tipo: "tras" }); }
  else if (t.abierta) {
    out.push({ tipo: "sinResolver" });
    if (total - 1 - ultimo >= HUECO) out.push({ tipo: "abandonada", de: ultimo });
  }
  return out;
}

// UNI-01: the tool «Tramas» is part of Historia. Its data (`ext.tramas`: plots, and the plots of each chapter) become plots with beats.
// Nothing goes away: the old data stay in `ext.legado` until the version 3.1. It runs each time that a project opens, and it only changes one that has the old data.
export function absorberTramas(ext: Record<string, any>, ahora: string): Record<string, any> {
  const { tramas: viejo, ...resto } = ext;
  if (!viejo || typeof viejo !== "object") return ext;
  const texto = (x: unknown) => (typeof x === "string" ? x : ""), ya = new Set<string>((Array.isArray(ext.historia?.tramas) ? ext.historia.tramas : []).map((t: any) => t?.id));
  const mapa = Object.entries<any>(viejo.map && typeof viejo.map === "object" ? viejo.map : {});
  const nuevas = (Array.isArray(viejo.plots) ? viejo.plots : []).filter((p: any) => p && typeof p.id === "string").map((p: any): Trama => {
    const beats = mapa.filter(([, ids]) => Array.isArray(ids) && ids.includes(p.id)).map(([cap]): Beat => {
      const nota = viejo.notas?.[`${cap}|${p.id}`];
      return { id: `${p.id}~${cap}`, texto: texto(nota?.texto), escenaId: cap, ...(FASES.includes(nota?.fase) ? { fase: nota.fase } : {}) };
    });
    return {
      id: ya.has(p.id) ? nuevoId() : p.id, nombre: texto(p.name) || "—", abierta: !beats.some((b) => b.fase === "resolucion"), beats, tipo: p.tipo === "subtrama" ? "subtrama" : "principal",
      ...(texto(p.color) ? { color: p.color } : {}), ...(texto(p.desc) ? { desc: p.desc } : {}), ...(Array.isArray(p.chars) ? { fichas: p.chars.filter((x: unknown) => typeof x === "string") } : {}),
    };
  });
  const antes = Array.isArray(ext.historia?.tramas) ? ext.historia.tramas : [];
  return { ...resto, ...(nuevas.length ? { historia: { ...ext.historia, tramas: [...antes, ...nuevas] } } : {}), migrado: { ...ext.migrado, tramas: ahora }, legado: { ...ext.legado, tramas: viejo } };
}

// Fija el saber de un personaje sobre un acontecimiento: sustituye el registro anterior de ese par.
export function fijarSaber(h: Historia, personajeId: string, acontecimientoId: string, saber: Saber | "", escenaId?: string): Historia {
  const resto = h.conocimiento.filter((k) => !(k.personajeId === personajeId && k.acontecimientoId === acontecimientoId));
  return { ...h, conocimiento: saber ? [...resto, { id: nuevoId(), personajeId, acontecimientoId, saber, ...(escenaId ? { escenaId } : {}) }] : resto };
}

export const marcar = (h: Historia, clave: string, estado: EstadoHallazgo | null): Historia => {
  const { [clave]: _, ...otros } = h.hallazgos;
  return { ...h, hallazgos: estado ? { ...otros, [clave]: estado } : otros };
};
