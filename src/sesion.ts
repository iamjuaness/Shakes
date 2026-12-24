// Sesiones de escritura (WRT-05): tiempo y palabras netas desde que se empieza, con meta opcional. No hay rachas ni avisos.
// El historial vive en `project.ext.sesiones`. Sin imports, para probarlo con node. Test: node src/sesion.test.ts
// `palabras0` and `palabrasAhora`: the written words of the project (`escritas` in tree.ts), not its size.
export interface Sesion { inicio: string; palabras0: number; meta?: number }
export interface Registro { inicio: string; fin: string; minutos: number; palabras: number; meta?: number }

const MAX_HISTORIAL = 100;

export const minutosDe = (s: Sesion, ahora: Date): number => Math.max(0, Math.floor((ahora.getTime() - Date.parse(s.inicio)) / 60_000));
// The option «Descanso de 5 minutos cada 25» (UNI-03): each half hour of the session has 25 minutes of work and 5 of rest.
const TRABAJO = 25 * 60_000, CICLO = 30 * 60_000;
export function faseDe(s: Sesion, ahora: Date): { descanso: boolean; quedan: number } { // `quedan`: ms to the next change
  const t = Math.max(0, ahora.getTime() - Date.parse(s.inicio)) % CICLO;
  return t < TRABAJO ? { descanso: false, quedan: TRABAJO - t } : { descanso: true, quedan: CICLO - t };
}
// The minutes that the rest still has. 0: it is time to write.
export const descansoDe = (s: Sesion, ahora: Date): number => { const f = faseDe(s, ahora); return f.descanso ? Math.ceil(f.quedan / 60_000) : 0; };
// Palabras netas: borrar más de lo escrito no da negativos.
export const palabrasDe = (s: Sesion, palabrasAhora: number): number => Math.max(0, palabrasAhora - s.palabras0);

export const leerSesiones = (ext: Record<string, any> | undefined): Registro[] => (Array.isArray(ext?.sesiones) ? ext!.sesiones.filter((r: any) => r && typeof r.inicio === "string" && Number.isFinite(r.palabras)) : []);

export function terminar(historial: Registro[], s: Sesion, ahora: Date, palabrasAhora: number): { historial: Registro[]; registro: Registro } {
  const registro: Registro = { inicio: s.inicio, fin: ahora.toISOString(), minutos: minutosDe(s, ahora), palabras: palabrasDe(s, palabrasAhora), ...(s.meta ? { meta: s.meta } : {}) };
  return { historial: [registro, ...historial].slice(0, MAX_HISTORIAL), registro };
}
