// Pestaña «Guía» (qué toca ahora) y el recorrido de la primera vez.
import { useEffect, useState } from "react";
import { pasos, siguiente } from "./progreso";
import type { Node, Project } from "./tree";
import { saveSettings } from "./settings";
import { t } from "./i18n";
import type { Key } from "./i18n";

export function Guia({ project, obra, onIr }: { project: Project; obra: Node; onIr: (tab: string) => void }) {
  const lista = pasos(project, obra), toca = siguiente(lista);
  return (
    <div className="panel guia">
      <h3>{t("guia.titulo", { t: obra.title })}</h3>
      {toca ? (
        <div className="guia-toca">
          <p><strong>{t("guia.siguiente")}: {t(`guia.${toca.id}`)}</strong></p>
          <p>{t(`guia.${toca.id}.d`)}</p>
          <button className="on" onClick={() => onIr(toca.tab)}>{t("guia.ir")}</button>
        </div>
      ) : <p className="mq-ok">✓ {t("guia.todo")}</p>}
      <ol>
        {lista.map((x) => (
          <li key={x.id} className={x.hecho ? "hecho" : ""}>
            <button onClick={() => onIr(x.tab)}>{x.hecho ? "✓ " : ""}{t(`guia.${x.id}`)}</button>
            <progress value={x.n} max={x.de} aria-label={t(`guia.${x.id}`)} />
            <span className="muted">{x.n} / {x.de}</span>
          </li>
        ))}
      </ol>
      <button onClick={() => saveSettings({ tour: false })}>{t("tour.ver")}</button>
    </div>
  );
}

// Recorrido de la primera vez: cada parada resalta una zona (si hay selector), cambia a la pestaña que la muestra
// y explica qué se puede hacer ahí y cómo, en pasos.
const TODAS = [
  ["hola", null, "book"], ["archivo", ".filemenu"], ["guia", "[data-tab=guide]"], ["modos", ".modos"],
  ["arbol", ".sidebar", "book"], ["hoja", ".main", "book"], ["cinta", ".ribbon", "book"],
  ["planificar", ".subtabs", "cards"], ["escribir", ".subtabs", "book"], ["editar", ".subtabs", "style"], ["publicar", ".subtabs", "layout"],
  ["buscar", "[data-tab=search]", "book"], ["herramientas", ".actbar"], ["paleta", ".buscar-accion"],
  ["vista", ".ribbon .rgroup:last-child"], ["estado", ".statusbar"], ["final", "[data-tab=guide]"],
] as const satisfies readonly (readonly [string, string | null, string?])[];
// Interfaz sencilla: solo lo que hay en pantalla, y cómo llegar al resto.
const SENCILLO = [
  ["hola", null, "book"], ["archivo", ".filemenu"], ["arbol", ".sidebar", "book"], ["hoja", ".main", "book"],
  ["pestanas", ".topbar .tabs", "book"], ["paleta", ".buscar-accion"], ["completo", ".completo"], ["estado", ".statusbar"], ["fin2", null],
] as const satisfies readonly (readonly [string, string | null, string?])[];
type Parada = readonly [string, string | null, string?];

export function Recorrido({ onTab, sencillo }: { onTab: (tab: string) => void; sencillo: boolean }) {
  const [i, setI] = useState(0);
  const PARADAS: readonly Parada[] = sencillo ? SENCILLO : TODAS;
  const [id, selector, tab] = PARADAS[Math.min(i, PARADAS.length - 1)];
  useEffect(() => { if (tab) onTab(tab); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let el: Element | null = null;
    const pinta = setTimeout(() => { // tras el cambio de pestaña, cuando la zona ya está en pantalla
      el = selector ? document.querySelector(selector) : null;
      el?.classList.add("tour-foco");
      el?.scrollIntoView({ block: "nearest" });
    }, 50);
    return () => { clearTimeout(pinta); el?.classList.remove("tour-foco"); };
  }, [selector, tab]);
  const fin = () => saveSettings({ tour: true });
  const ultima = i === PARADAS.length - 1;
  return (
    <div className={`tour ${selector === ".actbar" ? "izq" : ""}`} role="dialog" aria-label={t("tour.titulo")} onKeyDown={(e) => e.key === "Escape" && fin()}>
      <p><strong>{t(`tour.${id}` as Key)}</strong> <span className="muted">{i + 1} / {PARADAS.length}</span></p>
      <progress value={i + 1} max={PARADAS.length} aria-hidden />
      <p>{t(`tour.${id}.d` as Key, { n: PARADAS.length })}</p>
      <ul className="tour-como">{t(`tour.${id}.c` as Key).split("|").map((x) => <li key={x}>{x}</li>)}</ul>
      <div className="row">
        <button onClick={fin}>{t("tour.saltar")}</button>
        <span className="spacer" />
        {i > 0 && <button onClick={() => setI(i - 1)}>{t("tour.atras")}</button>}
        <button className="on" autoFocus onClick={() => (ultima ? fin() : setI(i + 1))}>{t(ultima ? "tour.fin" : "tour.mas")}</button>
      </div>
    </div>
  );
}
