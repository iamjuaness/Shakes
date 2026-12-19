// Metadatos de escena (STO-01, spec 15.3): todo opcional. Las personas y los lugares se guardan por id de ficha, no por nombre,
// para que renombrar una ficha no rompa la referencia. Fecha narrativa y estado editorial ya existen en el nodo (`date`, `status`).
// Sin imports, para probarlo con node. Test: node src/escena.test.ts
export interface EscenaMeta { pov?: string; lugar?: string; presentes?: string[]; objetivo?: string; conflicto?: string; resultado?: string; notas?: string }
export const CAMPOS_TEXTO = ["objetivo", "conflicto", "resultado", "notas"] as const;

// Quita lo vacío: una escena sin datos no lleva `escena`.
export function limpiar(m: EscenaMeta): EscenaMeta | undefined {
  const o: EscenaMeta = {};
  if (m.pov) o.pov = m.pov;
  if (m.lugar) o.lugar = m.lugar;
  if (m.presentes?.length) o.presentes = [...new Set(m.presentes)];
  for (const k of CAMPOS_TEXTO) if (m[k]?.trim()) o[k] = m[k];
  return Object.keys(o).length ? o : undefined;
}

export const cambiar = (actual: EscenaMeta | undefined, patch: Partial<EscenaMeta>): EscenaMeta | undefined => limpiar({ ...actual, ...patch });

// Referencias a fichas que ya no existen (para avisar, no para borrar en silencio).
export function huerfanas(m: EscenaMeta | undefined, ids: Set<string>): string[] {
  if (!m) return [];
  return [m.pov, m.lugar, ...(m.presentes ?? [])].filter((x): x is string => !!x && !ids.has(x));
}
