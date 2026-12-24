// The page «Herramientas» (PLU-03): a switch for each tool, by workspace, and the packs of structures and themes.
import { useState, type ReactNode } from "react";
import { catalog, fichas } from "../plugins/index";
import { elegir } from "./comun/guardar";
import { enIdioma, sirve } from "./herramientas";
import { t } from "./i18n";
import type { Zona } from "./pluginApi";
import { install, parsePlugin, uninstall, type Plugin, type PluginState } from "./plugins";
import { saveSettings, useSettings } from "./settings";
import { GENERIC_ICON, TOOL_ICONS } from "./toolIcons";
import type { Formato } from "./tree";
import { Icon } from "./ui/Icon";
import { Switch } from "./ui/Switch";
import { Tabs } from "./ui/Tabs";

type Cat = "herramienta" | "estructuras" | "tema";
const CATS: [Cat, "pg.tool" | "pg.struct" | "pg.theme"][] = [["herramienta", "pg.tool"], ["estructuras", "pg.struct"], ["tema", "pg.theme"]];
const ZONAS: Zona[] = ["planificar", "escribir", "editar", "publicar"];

const Fila = ({ icon, nombre, texto, children }: { icon?: string; nombre: string; texto: string; children: ReactNode }) => (
  <li className="fila-opcion">{icon && <Icon d={icon} />}<span><b>{nombre}</b><span className="muted">{texto}</span></span>{children}</li>
);

export function PluginsPanel({ state, onChange, alternar, onMsg, formato }: { state: PluginState; onChange: (s: PluginState) => void; alternar: (id: string, on: boolean) => void; onMsg: (m: string) => void; formato: Formato }) {
  const { verTodas } = useSettings();
  const [cat, setCat] = useState<Cat>("herramienta");
  const [q, setQ] = useState("");
  const aguja = q.trim().toLowerCase(), busca = (...s: string[]) => !aguja || s.join(" ").toLowerCase().includes(aguja);

  async function desdeArchivo() {
    const f = await elegir(".json,.shkp");
    if (!f) return;
    try {
      const p = parsePlugin(JSON.parse(await f.text()));
      if (typeof p === "string") return onMsg(t("pg.invalid", { e: p }));
      onChange(install(state, p));
      setCat(p.themes.length ? "tema" : "estructuras");
      onMsg(t("pg.added", { n: p.name }));
    } catch { onMsg(t("pg.badJson")); }
  }

  const halladas = fichas.filter((m) => busca(m.id, ...Object.values(m.nombre), ...Object.values(m.descripcion)));
  const visibles = halladas.filter((m) => verTodas || sirve(m, formato)), ocultas = fichas.filter((m) => !sirve(m, formato)).length;
  // The packs of the app, in the version that is in use, and the ones from a file.
  const packs = [...catalog.map((c) => state.plugins.find((p) => p.id === c.id) ?? c), ...state.plugins.filter((p) => !catalog.some((c) => c.id === p.id))].filter((p) => busca(p.name, p.id, p.description));
  const activo = (p: Plugin) => state.plugins.some((x) => x.id === p.id), ajeno = (p: Plugin) => !catalog.some((c) => c.id === p.id);
  const quitar = (p: Plugin) => ajeno(p) && <button onClick={() => onChange(uninstall(state, p.id))}>{t("pg.remove")}</button>;
  const estructuras = packs.filter((p) => p.structures.length || p.sceneTemplates.length), temas = packs.filter((p) => p.themes.length);
  const nada = <p className="muted">{t("pg.noHits")}</p>;

  return (
    <div className="panel">
      <div className="row">
        <input type="search" className="grow" placeholder={t("pg.search")} aria-label={t("pg.search")} value={q} onChange={(e) => setQ(e.target.value)} />
        {cat !== "herramienta" && <button onClick={() => void desdeArchivo()}>{t("pg.file")}</button>}
      </div>
      <Tabs className="seg" label={t("tab.plugins")} value={cat} onChange={(k) => setCat(k as Cat)} items={CATS.map(([id, l]) => ({ id, label: t(l) }))} />
      {cat === "herramienta" && <>
        {ZONAS.map((z) => {
          const suyas = visibles.filter((m) => m.zona === z);
          return suyas.length > 0 && (
            <section key={z} aria-label={t(`modo.${z}`)}>
              <h2>{t(`modo.${z}`)}</h2>
              <ul className="versions">{suyas.map((m) => (
                <Fila key={m.id} icon={TOOL_ICONS[m.id] ?? GENERIC_ICON} nombre={enIdioma(m.nombre)} texto={enIdioma(m.descripcion)}><Switch on={state.activas.includes(m.id)} set={(on) => alternar(m.id, on)} label={enIdioma(m.nombre)} /></Fila>
              ))}</ul>
            </section>
          );
        })}
        {!visibles.length && nada}
        {ocultas > 0 && <p className="row"><span className="muted">{t(verTodas ? "pg.todas" : "pg.otras", { n: ocultas })}</span><button onClick={() => saveSettings({ verTodas: !verTodas })}>{t(verTodas ? "pg.soloUtiles" : "pg.verTodas")}</button></p>}
      </>}
      {cat === "estructuras" && (estructuras.length ? <ul className="versions">{estructuras.map((p) => (
        <Fila key={p.id} nombre={p.name} texto={p.description}>{quitar(p) || <Switch on={activo(p)} set={(on) => onChange(on ? install(state, p) : uninstall(state, p.id))} label={p.name} />}</Fila>
      ))}</ul> : nada)}
      {cat === "tema" && <ul className="versions">
        <li><label className="check"><input type="radio" name="theme" checked={!state.theme} onChange={() => onChange({ ...state, theme: null })} />{t("pg.default")}</label></li>
        {temas.flatMap((p) => p.themes.map((x, i) => (
          <li key={`${p.id}:${i}`} className="fila-opcion"><label className="check"><input type="radio" name="theme" checked={state.theme === `${p.id}:${i}`} onChange={() => onChange({ ...install(state, p), theme: `${p.id}:${i}` })} />{x.name}<span className="muted">{p.name}</span></label>{i === 0 && quitar(p)}</li>
        )))}
      </ul>}
    </div>
  );
}
