import { useRef } from "react";
import type { Card } from "./tree";
import { MetaEscena, type PropsMeta } from "./MetaEscena";
import type { Mencion } from "./menciones";
import { idTipo, leerTipos, valoresDe } from "./fichas";
import { t } from "./i18n";
import { leerFuentes, leerNotas } from "./investigacion/fuentes";
import { deQuien } from "./investigacion/PanelNotas";
import { Icon } from "./ui/Icon";
import { useFocusBack } from "./ui/keyboard";

// Panel contextual (WRT-06): lo que la escena abierta pide consultar, sin salir del texto. No toma el foco del editor; abrir una ficha
// completa es una acción aparte. Los datos de la escena siguen al cursor (ESC-02) y son lo único que se cambia aquí.
export function Contexto({ capitulo: escena, cursor, fichas, cards, ext, pendientes, onChange, onPatch, onDecidir, onAbrir, onNota, onClose }: PropsMeta & { onClose: () => void; onNota: (id: string) => void; fichas: Card[]; pendientes: Mencion[]; onDecidir: (id: string, v: "si" | "no") => void; onAbrir: (id: string) => void }) {
  const caja = useRef<HTMLElement>(null);
  useFocusBack(caja);
  const tipos = leerTipos(ext), notas = leerNotas(ext).filter((n) => n.capitulos.includes(escena.id));
  return (
    <aside ref={caja} className="contexto" aria-label={t("ctx.titulo")} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <header className="side-head"><h2>{t("ctx.titulo")}</h2><button className="icon" aria-label={t("ctx.cerrar")} title={t("ctx.cerrar")} onClick={onClose}><Icon name="close" /></button></header>
      {escena.summary?.trim() && <details open><summary>{t("ctx.resumen")}</summary><p className="notas">{escena.summary}</p></details>}
      <MetaEscena key={escena.id} capitulo={escena} cursor={cursor} cards={cards} ext={ext} onChange={onChange} onPatch={onPatch} />
      {notas.length > 0 && (
        <section aria-label={t("ni.titulo")}>
          <h3>{t("ni.titulo")}</h3>
          {notas.map((n) => (
            <details key={n.id}>
              <summary>{n.texto.length > 60 ? n.texto.slice(0, 60).trimEnd() + "…" : n.texto || t("ni.sinTexto")}</summary>
              <p className="notas">{n.texto}</p>
              {(n.fuenteId || n.comentario) && <p className="notas">{[deQuien(n, leerFuentes(ext)), n.comentario].filter(Boolean).join(" · ")}</p>}
              {n.texto.trim() && <button onClick={() => onNota(n.id)}>{t("ni.insertar")}</button>}
            </details>
          ))}
        </section>
      )}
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
