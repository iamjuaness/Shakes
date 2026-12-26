// Espacios de trabajo (WRT-03): Focus, Draft, Research y Review. Cada uno es una combinación de pestaña, concentración y
// vista del editor que ya existen; el espacio activo se deduce de ese estado, no se guarda aparte.
// Sin imports, para probarlo con node. Test: node src/espacios.test.ts
export const ESPACIOS = ["focus", "draft", "research", "review"] as const;
export type Espacio = (typeof ESPACIOS)[number];
export type VistaEditor = "normal" | "continua" | "partida";
export interface Estado { tab: string; focus: boolean; vista: VistaEditor; panel: boolean } // panel: el panel contextual de la derecha

// Research = el panel contextual (las fichas que nombra la escena). Review = la pestaña de cambios y comentarios, o la revisión editorial.
export const preset = (e: Espacio): Estado => ({
  focus: { tab: "book", focus: true, vista: "normal", panel: false },
  draft: { tab: "book", focus: false, vista: "normal", panel: false },
  research: { tab: "book", focus: false, vista: "normal", panel: true },
  review: { tab: "review", focus: false, vista: "normal", panel: false },
})[e] as Estado;

export const espacioDe = ({ tab, focus, vista, panel }: Estado): Espacio | null =>
  focus ? "focus" : tab === "review" || tab === "editorial" ? "review" : tab !== "book" || vista !== "normal" ? null : panel ? "research" : "draft";
