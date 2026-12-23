// Cuestionario por grupos plegables con avance (n de m respondidas). Lo usan la Biblia del mundo y la Entrevista de personaje.
// Las respuestas se guardan por clave «grupo.n», así reordenar el texto de una pregunta no las pierde.
import type { ReactNode } from "react";
import { L } from "./idioma";

export interface Grupo { id: string; titulo: string; ayuda?: string; preguntas: string[] }
export type Respuestas = Record<string, string>;

export const clave = (g: string, i: number) => `${g}.${i}`;
export const respondidas = (g: Grupo, r: Respuestas) => g.preguntas.filter((_, i) => r[clave(g.id, i)]?.trim()).length;
export const avance = (gs: Grupo[], r: Respuestas) => {
  const total = gs.reduce((n, g) => n + g.preguntas.length, 0);
  const hechas = gs.reduce((n, g) => n + respondidas(g, r), 0);
  return { hechas, total, pct: total ? Math.round((hechas / total) * 100) : 0 };
};

// Markdown con las preguntas respondidas (las vacías no salen).
export function aMarkdown(gs: Grupo[], r: Respuestas, nivel = 2): string {
  const h = "#".repeat(nivel);
  return gs.flatMap((g) => {
    const qs = g.preguntas.flatMap((q, i) => (r[clave(g.id, i)]?.trim() ? [`**${q}**\n\n${r[clave(g.id, i)].trim()}`] : []));
    return qs.length ? [`${h} ${g.titulo}\n\n${qs.join("\n\n")}`] : [];
  }).join("\n\n");
}

export function Cuestionario({ grupos, resp, onResp, extra }: { grupos: Grupo[]; resp: Respuestas; onResp: (k: string, v: string) => void; extra?: (g: Grupo) => ReactNode }) {
  return (
    <div className="cuestionario">
      {grupos.map((g) => {
        const n = respondidas(g, resp);
        return (
          <details key={g.id} className="preg">
            <summary><b>{g.titulo}</b> <span className="muted">{n}/{g.preguntas.length}</span>{n === g.preguntas.length && " ✓"}</summary>
            {g.ayuda && <p className="muted">{g.ayuda}</p>}
            {g.preguntas.map((q, i) => (
              <label key={i} className="preg-q">
                <span>{q}</span>
                <textarea rows={2} value={resp[clave(g.id, i)] ?? ""} placeholder={L("Tu respuesta…", "Your answer…")} onChange={(e) => onResp(clave(g.id, i), e.target.value)} />
              </label>
            ))}
            {extra?.(g)}
          </details>
        );
      })}
    </div>
  );
}
