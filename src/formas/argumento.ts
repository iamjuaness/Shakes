// The argument of an essay or of an article (FMT-03): a thesis, its claims, and the evidence and the objections of each claim. It is in
// `ext.argumento`, by the id of the work, or of the chapter if each chapter is an article. Pure. Test: node src/formas/formas.test.ts
import { bloquesDe } from "../bloques.ts";
import type { Project } from "../tree.ts";

export const TIPOS_PUNTO = ["evidencia", "objecion"] as const;
export type TipoPunto = (typeof TIPOS_PUNTO)[number];
export interface Lugar { cap: string; cita?: string } // a chapter, and the words that are there
export interface Punto { id: string; tipo: TipoPunto; texto: string; fuenteId?: string; pagina?: string; lugar?: Lugar }
export interface Afirmacion { id: string; texto: string; lugar?: Lugar; puntos: Punto[] }
export interface Argumento { tesis: string; claves: string; afirmaciones: Afirmacion[] } // claves: the keywords of an article

type Ext = Record<string, any>;
const objetos = (x: unknown): Ext[] => (Array.isArray(x) ? x.filter((v) => v && typeof v === "object" && typeof v.id === "string") : []);
const texto = (x: unknown) => (typeof x === "string" ? x : ""), lugar = (x: any): { lugar?: Lugar } => (typeof x?.cap === "string" ? { lugar: { cap: x.cap, ...(texto(x.cita) ? { cita: x.cita } : {}) } } : {});
// Tolerant read: what is damaged is not on the screen, and it never stops the app.
export function leerArgumento(ext: Ext | undefined, obra: string): Argumento {
  const a = ext?.argumento?.[obra];
  return {
    tesis: texto(a?.tesis), claves: texto(a?.claves),
    afirmaciones: objetos(a?.afirmaciones).map((x) => ({
      id: x.id, texto: texto(x.texto), ...lugar(x.lugar),
      puntos: objetos(x.puntos).map((p) => ({ id: p.id, tipo: p.tipo === "objecion" ? "objecion" : "evidencia", texto: texto(p.texto), ...(texto(p.fuenteId) ? { fuenteId: p.fuenteId } : {}), ...(texto(p.pagina) ? { pagina: p.pagina } : {}), ...lugar(p.lugar) })),
    })),
  };
}
export const ponerArgumento = (p: Project, obra: string, f: (a: Argumento) => Argumento): Project => ({ ...p, ext: { ...p.ext, argumento: { ...p.ext?.argumento, [obra]: f(leerArgumento(p.ext, obra)) } } });
export const nuevaAfirmacion = (): Afirmacion => ({ id: crypto.randomUUID(), texto: "", puntos: [] });
export const nuevoPunto = (tipo: TipoPunto): Punto => ({ id: crypto.randomUUID(), tipo, texto: "" });

// What the argument does not have yet. A source that the user deleted is the same as no source.
export function faltas(a: Argumento, fuentes: ReadonlySet<string>): { sinEvidencia: Set<string>; sinFuente: Set<string> } {
  return {
    sinEvidencia: new Set(a.afirmaciones.filter((x) => !x.puntos.some((p) => p.tipo === "evidencia")).map((x) => x.id)),
    sinFuente: new Set(a.afirmaciones.flatMap((x) => x.puntos).filter((p) => p.tipo === "evidencia" && !(p.fuenteId && fuentes.has(p.fuenteId))).map((p) => p.id)),
  };
}
// The place of the words in the chapter. undefined: they changed, and the chapter opens at its start.
export function buscarLugar(html: string | undefined, cita: string | undefined): { bloque: number; ini: number; fin: number } | undefined {
  const c = cita?.trim();
  if (!c) return undefined;
  const bs = bloquesDe(html ?? "");
  for (let bloque = 0; bloque < bs.length; bloque++) { const ini = bs[bloque].texto.indexOf(c); if (ini >= 0) return { bloque, ini, fin: ini + c.length }; }
  return undefined;
}
