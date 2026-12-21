import type { Card, Node } from "./tree";
import { CAMPOS_TEXTO, huerfanas, type EscenaMeta } from "./escena";
import { t } from "./i18n";

// Metadatos opcionales de la escena (STO-01). Va plegado: no pide nada para escribir. Las personas y los lugares son fichas.
export function MetaEscena({ escena, cards, onChange }: { escena: Node; cards: Card[]; onChange: (patch: Partial<EscenaMeta>) => void }) {
  const m = escena.escena ?? {};
  const personajes = cards.filter((c) => c.type === "character");
  const objetos = cards.filter((c) => c.type === "object");
  const lugares = cards.filter((c) => c.type === "place");
  const perdidas = huerfanas(escena.escena, new Set(cards.map((c) => c.id)));
  const opciones = (lista: Card[], actual?: string) => (
    <>
      <option value="">—</option>
      {lista.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      {actual && !lista.some((c) => c.id === actual) && <option value={actual}>{t("esc.huerfana")}</option>}
    </>
  );
  const casillas = (lista: Card[]) => lista.map((c) => (
    <label key={c.id} className="chk"><input type="checkbox" checked={!!m.presentes?.includes(c.id)}
      onChange={(e) => onChange({ presentes: e.target.checked ? [...(m.presentes ?? []), c.id] : (m.presentes ?? []).filter((x) => x !== c.id) })} />{c.name}</label>
  ));
  return (
    <details className="meta-escena">
      <summary>{t("esc.titulo")}{escena.escena ? " •" : ""}</summary>
      {perdidas.length > 0 && <p className="warn" role="status">{t("esc.perdidas", { n: perdidas.length })}</p>}
      <div className="meta-grid">
        <label className="fld">{t("esc.pov")}<select value={m.pov ?? ""} onChange={(e) => onChange({ pov: e.target.value })}>{opciones(personajes, m.pov)}</select></label>
        <label className="fld">{t("esc.lugar")}<select value={m.lugar ?? ""} onChange={(e) => onChange({ lugar: e.target.value })}>{opciones(lugares, m.lugar)}</select></label>
        <fieldset className="fld"><legend>{t("esc.presentes")}</legend>
          {personajes.length === 0 ? <span className="muted">{t("esc.sinPersonajes")}</span> : casillas(personajes)}
        </fieldset>
        {objetos.length > 0 && <fieldset className="fld"><legend>{t("esc.objetos")}</legend>{casillas(objetos)}</fieldset>}
        {CAMPOS_TEXTO.map((k) => (
          <label key={k} className="fld">{t(`esc.${k}` as "esc.objetivo")}<textarea rows={2} value={m[k] ?? ""} onChange={(e) => onChange({ [k]: e.target.value })} /></label>
        ))}
      </div>
    </details>
  );
}
