import type { Card, Node, Project, Status } from "./tree";
import { STATUSES } from "./tree";
import type { Mencion } from "./menciones";
import type { DatosEscena } from "./escena";
import { MetaEscena } from "./MetaEscena";
import { CabezaForma, type PropsCabeza } from "./formas/CabezaForma";
import { Crumbs } from "./ui/PageHeader";
import type { Crumb } from "./ui/PageHeader";
import { t } from "./i18n";

// The head of the open chapter. It is on the page, above the text, so it scrolls away while you write.
export function SceneHead({ node, cursor, ext, crumbs, cards, mentions, forma, onPatch, onMeta, onCard, onContext, onWrite }: {
  node: Node; cursor?: string; ext: Project["ext"]; crumbs: Crumb[]; cards: Card[]; mentions: Mencion[]; forma: Pick<PropsCabeza, "obra" | "formato" | "lang" | "metrica" | "onNuevaFicha">;
  onPatch: (patch: Partial<Node>) => void; onMeta: (patch: Partial<DatosEscena>, escena: string) => void; onCard: (id: string) => void; onContext: () => void; onWrite: () => void;
}) {
  return (
    <header className="scene-head">
      <Crumbs items={crumbs} label={t("nav.ruta")} />
      <h1><input className="title" aria-label={t("title.rename")} title={t("title.rename")} value={node.title} onChange={(e) => onPatch({ title: e.target.value })}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onWrite(); } }} /></h1>
      <div className="scene-meta">
        <select className={`estado-escena st-${node.status ?? "none"}`} aria-label={t("scene.status")} title={t("scene.status")} value={node.status ?? ""} onChange={(e) => onPatch({ status: (e.target.value || undefined) as Status | undefined })}>
          <option value="">{t("status.none")}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
        </select>
        {mentions.length > 0 && <div className="mentions">
          <span className="muted">{t("scene.in")}</span>
          {mentions.filter((m) => !m.ambigua).map(({ card }) => <button key={card.id} className="chip" onClick={() => onCard(card.id)}>{card.name}</button>)}
          {mentions.filter((m) => m.ambigua).map(({ card }) => <button key={card.id} className="chip warnchip" title={t("men.confirmar")} onClick={onContext}>{card.name} ?</button>)}
        </div>}
      </div>
      <CabezaForma key={`f${node.id}`} {...forma} {...{ node, cards, ext, onMeta }} />
      <MetaEscena key={node.id} capitulo={node} cursor={cursor} cards={cards} ext={ext} onChange={onMeta} onPatch={onPatch} />
    </header>
  );
}
