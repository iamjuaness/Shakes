// The navigation of the application: menus, modes, the tabs of the mode and the tools. It is the same in every module.
import { useEffect, useRef } from "react";
import { ESENCIALES, GRUPOS, MODOS, grupoDe, modoDe } from "./progreso";
import type { Modo } from "./progreso";
import { ESPACIOS } from "./espacios";
import type { Espacio, VistaEditor } from "./espacios";
import { esContenedor } from "./tree";
import type { Node } from "./tree";
import { ejecutar, toolName } from "./herramientas";
import type { AppHost, Herramienta } from "./pluginApi";
import type { ExportKind } from "./exporting";
import type { ImportKind } from "./importing";
import { GENERIC_ICON, TOOL_ICONS } from "./toolIcons";
import type { IdAccion } from "./atajos";
import { teclaDe } from "./settings";
import { t, tr } from "./i18n";
import { idiomaDe } from "./lengua/idiomas";
import { abrirPaleta } from "./Paleta";
import { Icon } from "./ui/Icon";
import type { IconName } from "./ui/Icon";
import { Menu, Submenu } from "./ui/Menu";
import { Tabs } from "./ui/Tabs";

const tecla = (id: IdAccion) => { const k = teclaDe(id); return k && <kbd>{k}</kbd>; };

export interface TopBarProps {
  tabs: { id: string; label: string }[]; tab: string; onTab: (id: string) => void;
  book: Node; scope: Node; tools: Herramienta[]; host: () => AppHost; // the newest project, when the user starts an action
  file: { onNew: () => void; onOpen: () => void; onSave: () => void; onSaveAs: () => void; onClose: () => void; onExport: (k: ExportKind) => void; onImport: (k: ImportKind) => void; onExportAll: () => void };
  project: { goal: number; onGoal: (n: number) => void; lang: string; langs: string[][]; onLang: (c: string) => void; onData: () => void; onStructure: () => void; onSceneTpl?: () => void; onAddCard: () => void; onConvert: () => void };
  view: { workspace: Espacio | null; onWorkspace: (e: Espacio) => void; vista: VistaEditor; onVista?: (v: VistaEditor) => void; tree: boolean; onTree: () => void; context: boolean; onContext: () => void; find: boolean; session: boolean; onSession: () => void; rest: boolean; onRest: (on: boolean) => void; onFocus: () => void; simple: boolean; onSimple: () => void };
}

export function TopBar({ tabs, tab, onTab, book, scope, tools, host, file, project, view }: TopBarProps) {
  const label = (id: string) => tabs.find((x) => x.id === id)?.label ?? id;
  const mode = modoDe(tab), ofMode = (m: Modo): string[] => MODOS.find((x) => x.id === m)!.tabs.filter((id) => tabs.some((x) => x.id === id));
  // Each mode opens where you left it.
  const last = useRef<Partial<Record<Modo, string>>>({});
  useEffect(() => { if (mode) last.current[mode] = tab; }, [mode, tab]);
  const items = (ids: string[]) => [...ids, ...(ids.includes(tab) ? [] : [tab])].map((id) => ({ id, label: label(id) })); // the open tool is one more tab
  const toggle = (name: IconName, text: string, on: boolean | undefined, run: () => void, id?: string) => <button type="button" className="icon" data-tab={id} title={text} aria-label={text} aria-pressed={on} onClick={run}><Icon name={name} /></button>;

  return (
    <>
      <nav className={`topbar ${view.simple ? "sencilla" : ""}`} aria-label={t("nav.principal")}>
        {toggle("sidebar", t("pan.arbol"), view.tree, view.onTree)}
        <Menu className="filemenu" label={t("file.menu")}>
          <button onClick={file.onNew}>{t("file.new")}{tecla("nuevo")}</button>
          <button onClick={file.onOpen}>{t("file.open")}{tecla("abrir")}</button>
          <button onClick={file.onSave}>{t("file.save")}{tecla("guardar")}</button>
          <button onClick={file.onSaveAs}>{t("file.saveas")}{tecla("guardarComo")}</button>
          <hr />
          <Submenu label={t("file.importH")}>
            {(["md", "docx", "html", "fountain"] as const).map((k) => <button key={k} onClick={() => file.onImport(k)}>{t(`import.${k}`)}</button>)}
          </Submenu>
          <Submenu label={t("file.exportH")}>
            {esContenedor(book.kind) && <span className="muted">{t("export.scope", { what: scope.kind === "book" ? `«${scope.title}»` : t("export.all") })}</span>}
            {(["md", "docx", "epub", "pdf", "html", "tex", "fountain"] as const).filter((k) => k !== "fountain" || scope.kind !== "script").map((k) => <button key={k} onClick={() => file.onExport(k)}>{t(`export.${k}`)}</button>)}
            {tools.flatMap((x) => (x.actions ?? []).filter((a) => a.exporta).map((a) => <button key={x.id + a.label} onClick={() => void ejecutar(x, a, host())}>{tr("a." + a.label, a.label)}</button>))}
          </Submenu>
          <button title={t("file.copiaCompleta.title")} onClick={file.onExportAll}>{t("file.copiaCompleta")}</button>
          <hr />
          <button title={t("file.close.title")} onClick={file.onClose}>{t("file.close")}</button>
        </Menu>
        <Menu className="projmenu" label={t("g.project")}>
          <button onClick={project.onData}>{t("proj.data")}</button>
          <hr />
          <button onClick={project.onStructure}>{t("ins.structure")}</button>
          {project.onSceneTpl && <button onClick={project.onSceneTpl}>{t("ins.sceneTpl")}</button>}
          <button onClick={project.onAddCard}>{t("ins.card")}</button>
          <hr />
          <label className="fld">{t("proj.goal.label")}<input type="number" min={0} className="goal" value={project.goal || ""} placeholder="0" onChange={(e) => project.onGoal(Math.max(0, Math.floor(Number(e.target.value))) || 0)} /></label>
          <label className="fld">{t("book.lang")}<select value={project.lang} onChange={(e) => project.onLang(e.target.value)}>{project.langs.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
          {!idiomaDe(project.lang) && <p className="muted">{t("ed.sinIdioma")}</p>}
          {(book.kind === "book" || book.kind === "saga") && <hr />}
          {(book.kind === "book" || book.kind === "saga") && <button onClick={project.onConvert}>{t(book.kind === "book" ? "proj.toSaga" : "proj.toUniverse")}</button>}
        </Menu>
        <Menu className="viewmenu" label={t("g.view")}>
          <span className="grupo">{t("esp.titulo")}</span>
          {ESPACIOS.map((e) => <button key={e} aria-pressed={view.workspace === e} title={t(`esp.${e}.d` as "esp.focus.d")} onClick={() => view.onWorkspace(e)}>{t(`esp.${e}` as "esp.focus")}</button>)}
          <span className="grupo">{t("pan.titulo")}</span>
          <button aria-pressed={view.tree} onClick={view.onTree}>{t("pan.arbol")}</button>
          <button aria-pressed={view.context} onClick={view.onContext}>{t("ctx.titulo")}</button>
          <span className="grupo">{t("tab.book")}</span>
          {view.onVista && (["continua", "partida"] as const).map((v) => <button key={v} aria-pressed={view.vista === v} onClick={() => view.onVista!(view.vista === v ? "normal" : v)}>{t(`vista.${v}`)}</button>)}
          <hr />
          <button onClick={view.onSession}>{t(view.session ? "ses.terminar" : "ses.iniciar")}</button>
          <label className="check"><input type="checkbox" checked={view.rest} onChange={(e) => view.onRest(e.target.checked)} />{t("ses.descanso.op")}</label>
          {!view.simple && <><hr /><button title={t("simple.on.title")} onClick={view.onSimple}>{t("simple.on")}</button></>}
        </Menu>
        {view.simple ? <Tabs className="tabs modos" label={t("modo.titulo")} items={items(ESENCIALES).filter((x) => x.id !== "settings")} value={tab} onChange={onTab} /> : <>
          <Tabs className="tabs modos" label={t("modo.titulo")} value={mode ?? tab} onChange={(id) => onTab(id === "guide" ? id : last.current[id as Modo] ?? ofMode(id as Modo)[0])}
            items={[{ id: "guide", label: t("tab.guide") }, ...MODOS.map((m) => ({ id: m.id as string, label: t(`modo.${m.id}`) }))]} />
          <ToolsMenu tools={tools} tab={tab} onTab={onTab} host={host} />
        </>}
        <span className="spacer" />
        <button type="button" className="buscar-accion" title={t("pal.title")} aria-label={t("pal.btn")} onClick={abrirPaleta}><Icon name="command" /><span>{t("pal.btn")}…</span>{tecla("paleta")}</button>
        {toggle("comment", t("ctx.titulo"), view.context, view.onContext)}
        {toggle("search", t("nav.buscar"), view.find, () => onTab("search"), "search")}
        {toggle("focus", t("view.focus"), undefined, view.onFocus)}
        {toggle("settings", t("settings.open"), tab === "settings", () => onTab("settings"))}
        {view.simple && <button className="completo ghost" title={t("simple.full.title")} onClick={view.onSimple}>{t("simple.full")}</button>}
      </nav>
      {!view.simple && mode && <Tabs className="tabs subtabs" label={t(`modo.${mode}`)} items={items(ofMode(mode))} value={tab} onChange={onTab} />}
    </>
  );
}

// The tools that are on, by purpose. The ones that only work while you write or only export are not here: they have no page.
function ToolsMenu({ tools, tab, onTab, host }: { tools: Herramienta[]; tab: string; onTab: (id: string) => void; host: () => AppHost }) {
  const actions = (x: Herramienta) => (x.actions ?? []).filter((a) => !a.exporta);
  const shown = tools.filter((x) => x.Panel || actions(x).length);
  return (
    <Menu className="herramientas" label={t("bar.tools")}>
      {[...GRUPOS.map((g) => g.id), "otras"].map((id) => {
        const own = shown.filter((x) => (grupoDe(x.id)?.id ?? "otras") === id);
        return own.length > 0 && (
          <section key={id} aria-label={t(`grupo.${id}` as "grupo.mundo")}>
            <span className="grupo">{t(`grupo.${id}` as "grupo.mundo")}</span>
            {own.flatMap((x) => [
              ...(x.Panel ? [<button key={x.id} className={tab === x.id ? "on" : ""} onClick={() => onTab(x.id)}><Icon d={TOOL_ICONS[x.id] ?? GENERIC_ICON} />{toolName(x)}</button>] : []),
              ...actions(x).map((a) => <button key={x.id + a.label} title={toolName(x)} onClick={() => void ejecutar(x, a, host())}>{x.Panel ? <span className="ic" /> : <Icon d={TOOL_ICONS[x.id] ?? GENERIC_ICON} />}{tr("a." + a.label, a.label)}</button>),
            ])}
          </section>
        );
      })}
      <div className="pie"><button onClick={() => onTab("plugins")}><Icon name="add" />{t("tools.mas")}</button></div>
    </Menu>
  );
}
