import type { Card, Node } from "./tree";
import { t } from "./i18n";

// Panel contextual (WRT-06): lo que la escena abierta pide consultar, sin salir del texto. Es de solo lectura y no toma el foco
// del editor; abrir una ficha completa es una acción aparte.
export function Contexto({ escena, fichas, onAbrir }: { escena: Node; fichas: Card[]; onAbrir: (id: string) => void }) {
  return (
    <aside className="contexto" aria-label={t("ctx.titulo")}>
      <h2>{t("ctx.titulo")}</h2>
      {escena.summary?.trim() && <details open><summary>{t("ctx.resumen")}</summary><p className="notas">{escena.summary}</p></details>}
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
