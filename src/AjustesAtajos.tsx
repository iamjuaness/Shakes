// Settings › Shortcuts (EDI-13): each action with its keys. A new shortcut that is of another action is not accepted.
import { useState } from "react";
import { ACCIONES, atajoDe, choque, comboDe, type IdAccion, type Zona } from "./atajos";
import { t } from "./i18n";
import { saveSettings, teclaDe, useSettings, verTecla } from "./settings";

const ZONAS: Zona[] = ["app", "editor", "arbol"];
export function Atajos() {
  const { atajos } = useSettings();
  const [oye, setOye] = useState<IdAccion | null>(null); // the action that waits for its keys
  const [aviso, setAviso] = useState<{ id: IdAccion; texto: string } | null>(null);
  const quitar = (id: IdAccion) => { const { [id]: _, ...resto } = atajos; return resto; };
  const poner = (id: IdAccion, combo: string) => {
    const x = combo && choque(id, combo, atajos);
    if (x) return setAviso({ id, texto: x.tipo === "reservado" ? t("at.reservado", { k: verTecla(combo) }) : t("at.usado", { k: verTecla(combo), a: t(x.por.nombre) }) });
    saveSettings({ atajos: { ...atajos, [id]: combo } });
    setOye(null); setAviso(null);
  };
  const restaurar = (id: IdAccion) => {
    const resto = quitar(id), suyo = atajoDe(id, resto), x = suyo && choque(id, suyo, resto);
    if (x && x.tipo === "usado") return setAviso({ id, texto: t("at.usado", { k: verTecla(suyo), a: t(x.por.nombre) }) });
    saveSettings({ atajos: resto }); setAviso(null);
  };
  const tecla = (id: IdAccion) => (e: React.KeyboardEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === "Escape") { setOye(null); return setAviso(null); }
    if (e.key === "Backspace") return poner(id, "");
    const combo = comboDe(e.nativeEvent);
    if (combo) poner(id, combo);
  };
  return <>
    <div className="opcion"><div className="otexto"><small>{t("at.ayuda")}</small></div>
      <div className="octrl"><button disabled={!Object.keys(atajos).length} onClick={() => { saveSettings({ atajos: {} }); setAviso(null); }}>{t("at.todos")}</button></div></div>
    {ZONAS.map((z) => (
      <section key={z} className="atajos" aria-label={t(`at.${z}`)}>
        <h3>{t(`at.${z}`)}</h3>
        <ul>{ACCIONES.filter((a) => a.zona === z).map(({ id, nombre }) => (
          <li key={id}>
            <span>{t(nombre)}</span>
            {id in atajos && <button className="ghost" aria-label={t("at.restaurar1", { a: t(nombre) })} onClick={() => restaurar(id)}>{t("at.restaurar")}</button>}
            {/* React keeps the same button, so the focus stays on it. A click does not give the focus in WebKit. */}
            {oye === id
              ? <button className="on" onKeyDown={tecla(id)} onBlur={() => { setOye(null); setAviso(null); }}>{t("at.pulsa")}</button>
              : <button aria-label={t("at.cambiar", { a: t(nombre), k: teclaDe(id) || t("at.ninguno") })} onClick={(e) => { e.currentTarget.focus(); setAviso(null); setOye(id); }}><kbd>{teclaDe(id) || "—"}</kbd></button>}
            {aviso?.id === id && <p className="warn" role="alert">{aviso.texto}</p>}
          </li>
        ))}</ul>
      </section>
    ))}
  </>;
}
