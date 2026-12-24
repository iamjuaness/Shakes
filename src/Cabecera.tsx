// The head of each page: where it is, its title and its actions.
import { Icon } from "./ui/Icon";
import { PageHeader, type Crumb } from "./ui/PageHeader";
import { Tabs } from "./ui/Tabs";
import { ask, confirmAsk } from "./dialog";
import { getLang, t } from "./i18n";
import { tirarFicha } from "./papelera";
import { grupoDe, modoDe } from "./progreso";
import { saveSettings } from "./settings";
import { ancestros, esContenedor, esObra, snapshot } from "./tree";
import type { Taller } from "./useApp";

// Dónde está cada página: el modo, y dentro el grupo de la herramienta o el libro. En el manuscrito, las partes que lo contienen.
export function migasDe({ tab, tools, book, selected, setSelected, scope, card, setCardId }: Taller): Crumb[] {
  const modo = modoDe(tab), grupo = tools.some((x) => x.id === tab && x.Panel) && grupoDe(tab);
  return tab === "book"
    ? ancestros(book, selected).map((n) => ({ label: n.title, onClick: () => setSelected(n.id) }))
    : [...(modo ? [{ label: t(`modo.${modo}`) }] : []), ...(grupo ? [{ label: t(`grupo.${grupo.id}` as "grupo.mundo") }] : []), ...(["escaleta", "timeline", "style", "editorial", "review", "layout"].includes(tab) ? [{ label: scope.title }] : []),
      ...(card && (tab === "cards" || tab === "map") ? [{ label: t(`tab.${tab}`), onClick: () => setCardId(null) }] : [])];
}

const titulo = (valor: string, nombre: string, cambia: (v: string) => void) => <input className="title" aria-label={nombre} title={nombre} value={valor} onChange={(e) => cambia(e.target.value)} />;

export function Cabecera(a: Taller) {
  const { tab, editable, current, cambiarNodo, card, patchCard, setProject, setCardId, tabs, tools, book, ambito, setAmbito, nuevaFicha } = a;
  const migas = migasDe(a);
    if (tab === "book") return editable || !current ? null : <PageHeader crumbs={migas} crumbsLabel={t("nav.ruta")} title={titulo(current.title, t("title.rename"), (title) => cambiarNodo({ title }))} description={esObra(current.kind) || esContenedor(current.kind) ? t("bm.hint") : undefined} />;
    if (card && (tab === "cards" || tab === "map")) return (
      <PageHeader crumbs={migas} crumbsLabel={t("nav.ruta")} title={titulo(card.name, t("card.name"), (name) => patchCard(card.id, { name }))}>
        <button className="danger" onClick={async () => { if (await confirmAsk(t("d.deleteCard", { name: card.name }), t("d.aPapelera"))) { setProject((p) => tirarFicha(p, card.id)); setCardId(null); } }}>{t("card.delete")}</button>
      </PageHeader>
    );
    return (
      <PageHeader crumbs={migas} crumbsLabel={t("nav.ruta")} title={tabs.find((x) => x.id === tab)?.label ?? t("tab.settings")} description={tools.some((x) => x.id === tab && x.Panel) ? undefined : t(`cab.${tab}` as "cab.escaleta")}>
        {esContenedor(book.kind) && ["escaleta", "timeline", "style", "editorial", "review", "layout"].includes(tab) && <Tabs className="segmented" label={t("proj.scope.title")} value={ambito} onChange={(v) => setAmbito(v as "libro" | "todo")} items={[{ id: "libro", label: t("proj.scope.book") }, { id: "todo", label: t("proj.scope.all") }]} />}
        {(tab === "cards" || tab === "map") && <button className="on" onClick={nuevaFicha}><Icon name="add" />{t("ins.card")}</button>}
        {tab === "versions" && <button className="on" onClick={async () => { const l = await ask(t("ver.name"), new Date().toLocaleString(getLang(), { dateStyle: "medium", timeStyle: "short" })); if (l !== null) setProject((p) => snapshot(p, l)); }}>{t("ver.save")}</button>}
        {tab === "guide" && <button onClick={() => saveSettings({ tour: false })}>{t("tour.ver")}</button>}
      </PageHeader>
    );
}
