// Metadatos de escena (STO-01, spec 15.3): todo opcional. Las personas y los lugares se guardan por id de ficha, no por nombre,
// para que renombrar una ficha no rompa la referencia. Desde el formato 3 van en `Node.escenas`, por id de escena (tramos.ts).
// Solo importa tipos, para probarlo con node. Test: node src/escena.test.ts
import type { FechaMundo } from "./fecha.ts";
import type { Status } from "./tree.ts";
export interface EscenaMeta { pov?: string; lugar?: string; presentes?: string[]; objetivo?: string; conflicto?: string; resultado?: string; notas?: string; remite?: string; destinatario?: string; responde?: string } // the last three are of a letter (FMT-04): two cards, and the chapter that it answers
export interface DatosEscena extends EscenaMeta { titulo?: string; resumen?: string; estado?: Status; fecha?: FechaMundo; meta?: number }
export const CAMPOS_TEXTO = ["objetivo", "conflicto", "resultado", "notas"] as const;

// Quita lo vacío: una escena sin datos no está en `escenas`.
export function limpiar(m: DatosEscena): DatosEscena | undefined {
  const o: DatosEscena = {};
  if (m.titulo?.trim()) o.titulo = m.titulo;
  if (m.resumen?.trim()) o.resumen = m.resumen;
  if (m.estado) o.estado = m.estado;
  if (m.fecha) o.fecha = m.fecha;
  if (m.meta) o.meta = m.meta;
  if (m.pov) o.pov = m.pov;
  if (m.lugar) o.lugar = m.lugar;
  if (m.remite) o.remite = m.remite;
  if (m.destinatario) o.destinatario = m.destinatario;
  if (m.responde) o.responde = m.responde;
  if (m.presentes?.length) o.presentes = [...new Set(m.presentes)];
  for (const k of CAMPOS_TEXTO) if (m[k]?.trim()) o[k] = m[k];
  return Object.keys(o).length ? o : undefined;
}

export const cambiar = (actual: DatosEscena | undefined, patch: Partial<DatosEscena>): DatosEscena | undefined => limpiar({ ...actual, ...patch });

// Referencias a fichas que ya no existen (para avisar, no para borrar en silencio).
export function huerfanas(m: EscenaMeta | undefined, ids: Set<string>): string[] {
  if (!m) return [];
  return [m.pov, m.lugar, m.remite, m.destinatario, ...(m.presentes ?? [])].filter((x): x is string => !!x && !ids.has(x));
}
