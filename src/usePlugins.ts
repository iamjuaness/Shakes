// The tools that are on and the packs, and what they give to the app: theme, structures, templates and tools.
import { useEffect, useRef, useState } from "react";
import { ESSENTIAL, ESSENTIAL_NEW, catalog, fichas } from "../plugins/index";
import { anotar } from "./diagnostico";
import { alApagarHerramienta, cargarHerramienta, enIdioma, toolName } from "./herramientas";
import { t } from "./i18n";
import type { Herramienta } from "./pluginApi";
import { activeTheme, allSceneTemplates, allStructures, encender, ponerAlDia, themeCss, type PluginState } from "./plugins";
import { ESPACIOS } from "./espacios";
import { poner } from "./resaltar";
import { getSettings, mostrarMarcas, saveSettings } from "./settings";
import { idbGet, idbSet } from "./store";
import { books, templates, type Node } from "./tree";

const alDia = (s?: PluginState) => ponerAlDia(s, { catalogo: catalog, herramientas: fichas.map((f) => f.id), esenciales: ESSENTIAL, nuevas: ESSENTIAL_NEW });

export function usePlugins(book: Node, setWarn: (m: string) => void, flash: (m: string) => void) {
  // Globales de la app (no van en el .shks). El tema se inyecta como <style> al final del <head>.
  const [plug, setPlug] = useState<PluginState | null>(null); // null: it is not read yet
  const guardable = useRef(false);
  useEffect(() => {
    idbGet<PluginState>("plugins").then((s) => {
      guardable.current = true;
      if (!s?.activas && s?.plugins.some((p) => p.id === "sesion-pomodoro")) saveSettings({ descanso: true }); // UNI-03: the timer is now an option of the session
      if (s && !s.activas) saveSettings({ tipografia: s.plugins.some((p) => p.id === "dialogo-auto") }); // UNI-09: the tool of the dialogue is now the typography of the language
      if (s && !s.activas && !s.plugins.some((p) => p.id === "repeticiones")) saveSettings({ resaltar: poner(getSettings().resaltar, ESPACIOS, ["repeticiones", "muletillas"], false) }); // UNI-05: these marks are now of the app
      setPlug(alDia(s));
    }).catch((e) => { anotar("plugins.leer", e); setPlug(alDia()); }); // no se pudo leer: esenciales en memoria, sin sobrescribir lo guardado
  }, []);
  useEffect(() => {
    if (!plug) return;
    if (guardable.current) idbSet("plugins", plug).catch((e) => { anotar("plugins.guardar", e); setWarn(t("w.plugins")); });
    let el = document.getElementById("shakes-plugin-theme");
    if (!el) { el = document.createElement("style"); el.id = "shakes-plugin-theme"; document.head.appendChild(el); }
    el.textContent = themeCss(activeTheme(plug));
  }, [plug]);

  const alternar = (id: string, on: boolean) => {
    setPlug((s) => s && encender(s, id, on));
    if (on) mostrarMarcas(id);
  };
  useEffect(() => alApagarHerramienta((x, sola) => { setPlug((s) => s && encender(s, x.id, false)); flash(t(sola ? "tool.apagadaSola" : "tool.apagada", { n: toolName(x) })); }));
  // Un proyecto con guion necesita la herramienta Guion (formato y teclas): se enciende sola.
  const hayGuion = books(book).some((b) => b.kind === "script"), faltaGuion = hayGuion && !!plug && !plug.activas.includes("guion");
  useEffect(() => { if (hayGuion && faltaGuion) alternar("guion", true); }, [hayGuion, !plug]); // eslint-disable-line react-hooks/exhaustive-deps -- the user can turn it off

  // The code of each tool loads when it is on (PLU-01). The ones that fail do not stop the others.
  const [tools, setTools] = useState<Herramienta[] | null>(null); // null: the first load is not over
  const claves = plug && fichas.filter((f) => plug.activas.includes(f.id)).map((f) => f.id).join();
  useEffect(() => {
    if (claves === null) return;
    let vigente = true;
    const ids = claves ? claves.split(",") : [];
    void Promise.all(ids.map(cargarHerramienta)).then((l) => {
      if (!vigente) return;
      setTools(l.filter((x) => x !== null));
      const faltan = ids.filter((_, i) => !l[i]);
      if (faltan.length) flash(t("tool.noCarga", { n: faltan.map((id) => enIdioma(fichas.find((f) => f.id === id)!.nombre)).join(", ") }));
    });
    return () => { vigente = false; };
  }, [claves]); // eslint-disable-line react-hooks/exhaustive-deps

  const packs = plug ?? VACIO;
  return { plug: packs, setPlug: (s: PluginState) => setPlug(s), alternar, tools: tools ?? NINGUNA, toolsListas: !!tools, structures: [...templates(), ...allStructures(packs)], sceneTpls: allSceneTemplates(packs) };
}
const VACIO: PluginState = { plugins: [], activas: [], theme: null }, NINGUNA: Herramienta[] = [];
