// Espacios de trabajo (WRT-03): Focus, Draft, Research y Review. Cada uno es una combinación de pestaña, concentración y
// vista del editor que ya existen; el espacio activo se deduce de ese estado, no se guarda aparte.
// Sin imports, para probarlo con node. Test: node src/espacios.test.ts
export const ESPACIOS = ["focus", "draft", "research", "review"] as const;
export type Espacio = (typeof ESPACIOS)[number];
export type VistaEditor = "normal" | "continua" | "partida";
export interface Estado { tab: string; focus: boolean; vista: VistaEditor }

// Research = dos capítulos a la vez (el segundo editor sirve para consultar). Review = la pestaña de cambios y comentarios.
export const preset = (e: Espacio): Estado => ({
  focus: { tab: "book", focus: true, vista: "normal" },
  draft: { tab: "book", focus: false, vista: "normal" },
  research: { tab: "book", focus: false, vista: "partida" },
  review: { tab: "review", focus: false, vista: "normal" },
})[e] as Estado;

export const espacioDe = ({ tab, focus, vista }: Estado): Espacio | null =>
  focus ? "focus" : tab === "review" ? "review" : tab !== "book" ? null : vista === "partida" ? "research" : vista === "normal" ? "draft" : null;
