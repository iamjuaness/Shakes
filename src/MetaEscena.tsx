import { useState } from "react";
import { CampoFecha } from "./CampoFecha";
import { leerCrono } from "./cronologia";
import { CAMPOS_TEXTO, huerfanas, type DatosEscena } from "./escena";
import { t } from "./i18n";
import { nombreTramo, tramos } from "./tramos";
import type { Card, Node, Project } from "./tree";

// Metadatos opcionales de la escena (STO-01). Va plegado: no pide nada para escribir. Las personas y los lugares son fichas.
// If the chapter has more than one scene, the data are the ones of the scene where the cursor is (ESC-02). A selector shows another one until the
// cursor goes to another scene. `onPatch` changes the chapter.
export interface PropsMeta { capitulo: Node; cursor?: string; cards: Card[]; ext: Project["ext"]; onChange: (patch: Partial<DatosEscena>, escena: string) => void; onPatch: (patch: Partial<Node>) => void }
export function MetaEscena({ capitulo, cursor, cards, ext, onChange, onPatch }: PropsMeta) {
  const lista = tramos(capitulo), [elegida, setElegida] = useState<{ cursor?: string; id: string }>();
  const id = elegida && elegida.cursor === cursor ? elegida.id : cursor, escena = lista.find((x) => x.id === id) ?? lista[0], varias = lista.length > 1;
  const m = escena.datos ?? {}, cambiar = (patch: Partial<DatosEscena>) => onChange(patch, escena.id);
  const personajes = cards.filter((c) => c.type === "character");
  const objetos = cards.filter((c) => c.type === "object");
  const lugares = cards.filter((c) => c.type === "place");
  const perdidas = huerfanas(m, new Set(cards.map((c) => c.id)));
  const meta = (texto: string, valor: number | undefined, al: (n: number | undefined) => void) => (
    <label className="fld">{texto}<input type="number" min={0} placeholder="0" value={valor || ""} onChange={(e) => al(Math.max(0, Math.floor(Number(e.target.value))) || undefined)} /></label>
  );
  const opciones = (lista: Card[], actual?: string) => (
    <>
      <option value="">—</option>
      {lista.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      {actual && !lista.some((c) => c.id === actual) && <option value={actual}>{t("esc.huerfana")}</option>}
    </>
  );
  const casillas = (lista: Card[]) => lista.map((c) => (
    <label key={c.id} className="chk"><input type="checkbox" checked={!!m.presentes?.includes(c.id)}
      onChange={(e) => cambiar({ presentes: e.target.checked ? [...(m.presentes ?? []), c.id] : (m.presentes ?? []).filter((x) => x !== c.id) })} />{c.name}</label>
  ));
  return (
    <details className="meta-escena">
      <summary>{t(varias ? "esc.titulos" : "esc.titulo")}{capitulo.escenas || capitulo.goal ? " •" : ""}</summary>
      {perdidas.length > 0 && <p className="warn" role="status">{t("esc.perdidas", { n: perdidas.length })}</p>}
      <div className="meta-grid">
        {varias && <>
          <label className="fld">{t("esc.cual")}<select value={escena.id} onChange={(e) => setElegida({ cursor, id: e.target.value })}>{lista.map((x) => <option key={x.id} value={x.id}>{x.indice + 1}. {nombreTramo(x)}</option>)}</select></label>
          <label className="fld">{t("esc.nombre")}<input value={m.titulo ?? ""} onChange={(e) => cambiar({ titulo: e.target.value })} /></label>
          <label className="fld ancho">{t("esc.resumen")}<textarea rows={2} value={m.resumen ?? ""} onChange={(e) => cambiar({ resumen: e.target.value })} /></label>
        </>}
        <div className="fld ancho">{t("scene.date")}<CampoFecha key={escena.id} valor={m.fecha} calendario={leerCrono(ext).calendario} nombre={t("scene.date")} onChange={(fecha) => cambiar({ fecha })} /></div>
        {meta(t(varias ? "scene.goalCap" : "scene.goal"), capitulo.goal, (goal) => onPatch({ goal }))}
        {varias && meta(t("scene.goalEsc"), m.meta, (n) => cambiar({ meta: n }))}
        <label className="fld">{t("esc.pov")}<select value={m.pov ?? ""} onChange={(e) => cambiar({ pov: e.target.value })}>{opciones(personajes, m.pov)}</select></label>
        <label className="fld">{t("esc.lugar")}<select value={m.lugar ?? ""} onChange={(e) => cambiar({ lugar: e.target.value })}>{opciones(lugares, m.lugar)}</select></label>
        <fieldset className="fld"><legend>{t("esc.presentes")}</legend>
          {personajes.length === 0 ? <span className="muted">{t("esc.sinPersonajes")}</span> : casillas(personajes)}
        </fieldset>
        {objetos.length > 0 && <fieldset className="fld"><legend>{t("esc.objetos")}</legend>{casillas(objetos)}</fieldset>}
        {CAMPOS_TEXTO.map((k) => (
          <label key={k} className="fld">{t(`esc.${k}` as "esc.objetivo")}<textarea rows={2} value={m[k] ?? ""} onChange={(e) => cambiar({ [k]: e.target.value })} /></label>
        ))}
      </div>
    </details>
  );
}
