import type { Card, Node } from "./tree";
import type { Mencion } from "./menciones";
import { t } from "./i18n";

// Panel contextual (WRT-06): lo que la escena abierta pide consultar, sin salir del texto. Es de solo lectura y no toma el foco
// del editor; abrir una ficha completa es una acción aparte.
export function Contexto({ escena, fichas, pendientes, onDecidir, onAbrir }: { escena: Node; fichas: Card[]; pendientes: Mencion[]; onDecidir: (id: string, v: "si" | "no") => void; onAbrir: (id: string) => void }) {
  return (
    <aside className="contexto" aria-label={t("ctx.titulo")}>
      <h2>{t("ctx.titulo")}</h2>
      {escena.summary?.trim() && <details open><summary>{t("ctx.resumen")}</summary><p className="notas">{escena.summary}</p></details>}
      {pendientes.length > 0 && (
        <section aria-label={t("men.titulo")}>
          <h3>{t("men.titulo")}</h3>
          {pendientes.map((m) => (
            <div key={m.card.id} className="pendiente">
              <span>{t("men.pregunta", { n: m.card.name, o: m.conCon.map((c) => c.name).join(", ") })}</span>
              <button onClick={() => onDecidir(m.card.id, "si")}>{t("men.si")}</button>
              <button onClick={() => onDecidir(m.card.id, "no")}>{t("men.no")}</button>
            </div>
          ))}
        </section>
      )}
      {fichas.length === 0 ? <p className="empty">{t("ctx.vacio")}</p> : fichas.map((c) => (
        <details key={c.id}>
          <summary>{c.name} · {t(`types.${c.type}` as "types.character")}</summary>
          {c.notes.trim() && <p className="notas">{c.notes}</p>}
          <button onClick={() => onAbrir(c.id)}>{t("ctx.abrir")}</button>
        </details>
      ))}
    </aside>
  );
}
