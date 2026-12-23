import type { Card, Node } from "./tree";
import type { Mencion } from "./menciones";
import { idTipo, leerTipos, valoresDe } from "./fichas";
import { t } from "./i18n";
import { Icon } from "./ui/Icon";

// Panel contextual (WRT-06): lo que la escena abierta pide consultar, sin salir del texto. Es de solo lectura y no toma el foco
// del editor; abrir una ficha completa es una acción aparte.
export function Contexto({ escena, fichas, cards, ext, pendientes, onDecidir, onAbrir, onClose }: { onClose: () => void; escena: Node; fichas: Card[]; cards: Card[]; ext?: Record<string, any>; pendientes: Mencion[]; onDecidir: (id: string, v: "si" | "no") => void; onAbrir: (id: string) => void }) {
  const tipos = leerTipos(ext);
  return (
    <aside className="contexto" aria-label={t("ctx.titulo")}>
      <header className="side-head"><h2>{t("ctx.titulo")}</h2><button className="icon" aria-label={t("ctx.cerrar")} title={t("ctx.cerrar")} onClick={onClose}><Icon name="close" /></button></header>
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
      {fichas.length === 0 ? <p className="muted">{t("ctx.vacio")}</p> : fichas.map((c) => (
        <details key={c.id}>
          <summary>{c.name} <span className="muted">{idTipo(c, tipos) === c.type ? t(`type.${c.type}`) : tipos.find((x) => x.id === c.tipo)!.nombre}</span></summary>
          {valoresDe(c, tipos, cards).map(([k, v], i) => <p key={i} className="notas"><b>{k}:</b> {v}</p>)}
          {c.notes.trim() && <p className="notas">{c.notes}</p>}
          <button onClick={() => onAbrir(c.id)}>{t("ctx.abrir")}</button>
        </details>
      ))}
    </aside>
  );
}
