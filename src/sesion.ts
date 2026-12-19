// Sesiones de escritura (WRT-05): tiempo y palabras netas desde que se empieza, con meta opcional. No hay rachas ni avisos.
// El historial vive en `project.ext.sesiones`. Sin imports, para probarlo con node. Test: node src/sesion.test.ts
export interface Sesion { inicio: string; palabras0: number; meta?: number }
export interface Registro { inicio: string; fin: string; minutos: number; palabras: number; meta?: number }

const MAX_HISTORIAL = 100;

export const minutosDe = (s: Sesion, ahora: Date): number => Math.max(0, Math.floor((ahora.getTime() - Date.parse(s.inicio)) / 60_000));
// Palabras netas: borrar más de lo escrito no da negativos.
export const palabrasDe = (s: Sesion, palabrasAhora: number): number => Math.max(0, palabrasAhora - s.palabras0);

export const leerSesiones = (ext: Record<string, any> | undefined): Registro[] => (Array.isArray(ext?.sesiones) ? ext!.sesiones.filter((r: any) => r && typeof r.inicio === "string" && Number.isFinite(r.palabras)) : []);

export function terminar(historial: Registro[], s: Sesion, ahora: Date, palabrasAhora: number): { historial: Registro[]; registro: Registro } {
  const registro: Registro = { inicio: s.inicio, fin: ahora.toISOString(), minutos: minutosDe(s, ahora), palabras: palabrasDe(s, palabrasAhora), ...(s.meta ? { meta: s.meta } : {}) };
  return { historial: [registro, ...historial].slice(0, MAX_HISTORIAL), registro };
}
