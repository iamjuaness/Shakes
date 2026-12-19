// Datos de Story Intelligence (STO-05, 06, 07): tramas, acontecimientos y matriz de conocimiento. Viven en `project.ext.historia`.
// Todo se refiere a escenas y fichas por id. Sin imports, para probarlo con node. Test: node src/historia.test.ts
export interface Beat { id: string; texto: string; escenaId?: string }
export interface Trama { id: string; nombre: string; abierta: boolean; beats: Beat[] }
export interface Acontecimiento { id: string; titulo: string; fecha?: string; escenaId?: string; fichas: string[] }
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
    tramas: lista<Trama>(h?.tramas, (t) => typeof t.id === "string" && typeof t.nombre === "string").map((t) => ({ ...t, abierta: t.abierta !== false, beats: lista<Beat>(t.beats, (b) => typeof b.id === "string" && typeof b.texto === "string") })),
    eventos: lista<Acontecimiento>(h?.eventos, (e) => typeof e.id === "string" && typeof e.titulo === "string").map((e) => ({ ...e, fichas: Array.isArray(e.fichas) ? e.fichas.filter((x: unknown) => typeof x === "string") : [] })),
    conocimiento: lista<Conocimiento>(h?.conocimiento, (k) => typeof k.id === "string" && SABER.includes(k.saber)),
    hallazgos: h?.hallazgos && typeof h.hallazgos === "object" ? h.hallazgos : {},
  };
}

const nuevoId = () => crypto.randomUUID();
export const nuevaTrama = (nombre: string): Trama => ({ id: nuevoId(), nombre: nombre.trim(), abierta: true, beats: [] });
export const nuevoBeat = (texto: string, escenaId?: string): Beat => ({ id: nuevoId(), texto: texto.trim(), ...(escenaId ? { escenaId } : {}) });
export const nuevoAcontecimiento = (titulo: string): Acontecimiento => ({ id: nuevoId(), titulo: titulo.trim(), fichas: [] });

// Fija el saber de un personaje sobre un acontecimiento: sustituye el registro anterior de ese par.
export function fijarSaber(h: Historia, personajeId: string, acontecimientoId: string, saber: Saber | "", escenaId?: string): Historia {
  const resto = h.conocimiento.filter((k) => !(k.personajeId === personajeId && k.acontecimientoId === acontecimientoId));
  return { ...h, conocimiento: saber ? [...resto, { id: nuevoId(), personajeId, acontecimientoId, saber, ...(escenaId ? { escenaId } : {}) }] : resto };
}

export const marcar = (h: Historia, clave: string, estado: EstadoHallazgo | null): Historia => {
  const { [clave]: _, ...otros } = h.hallazgos;
  return { ...h, hallazgos: estado ? { ...otros, [clave]: estado } : otros };
};
