import { useEffect, useMemo, useState } from "react";
import { recentList, recentRemove } from "./store";
import type { Recent } from "./store";
import { newProject, templates } from "./tree";
import { isAbort, pickProject, readHandle } from "./fileio";
import { getLang, t } from "./i18n";
import type { Key } from "./i18n";
import { SPELL_LANGS, langName } from "./lenguas";
import { SettingsPanel } from "./SettingsPanel";
import type { Seccion } from "./SettingsPanel";
import { getProjectsDir } from "./settings";
import { carpetaDe } from "./tauriFs";
import type { Update } from "./update";
import type { Formato, Project, Template, Tipo } from "./tree";

export interface Session { project: Project; handle: any }

// Plantillas: la primera es un proyecto totalmente en blanco; luego un tipo de obra por cada clase de escrito.
const FORMATOS_INICIO: [string, Formato, Tipo][] = [["book", "novel", "book"], ["short", "short", "book"], ["poetry", "poetry", "book"], ["essay", "essay", "book"], ["article", "article", "book"], ["diary", "diary", "book"], ["letters", "letters", "book"], ["script", "film", "script"], ["theatre", "theatre", "script"], ["comic", "comic", "script"], ["audio", "audio", "script"]];
interface Plantilla { id: string; nombre: string; info: string; tipo: Tipo; tpl?: Template; formato?: Formato }
const plantillas = (): Plantilla[] => [
  { id: "blank", nombre: t("pl.blank"), info: t("pl.blank.i"), tipo: "blank" },
  ...FORMATOS_INICIO.map(([id, formato, tipo]) => ({ id, nombre: t(`pl.${id}` as Key), info: t(`pl.${id}.i` as Key), tipo, formato })),
  { id: "saga", nombre: t("pl.saga"), info: t("pl.saga.i"), tipo: "saga" },
  { id: "universe", nombre: t("pl.universe"), info: t("pl.universe.i"), tipo: "universe" },
  ...templates().map((tp, i) => ({ id: "t" + i, nombre: tp.name, info: t("pl.tpl.i", { n: tp.parts.length }), tipo: "book" as Tipo, tpl: tp })),
];
const EN_INICIO = 7; // plantillas visibles en Inicio; el resto en «Nuevo»

// Miniatura de página con el color de cada tipo de obra.
const TONOS: Record<string, number> = { book: 262, short: 200, poetry: 330, essay: 160, article: 30, diary: 45, letters: 10, script: 220, theatre: 350, comic: 280, audio: 185, saga: 245, universe: 300 };
function Miniatura({ p }: { p: Plantilla }) {
  if (p.id === "blank") return <span className="thumb blank" aria-hidden="true"><span className="mas">+</span></span>;
  const h = TONOS[p.id] ?? 262;
  return (
    <span className="thumb" aria-hidden="true" style={{ "--h": h } as React.CSSProperties}>
      <span className="banda" />
      <span className="letra">{p.nombre.slice(0, 1)}</span>
      <span className="lineas"><i /><i /><i /><i /></span>
    </span>
  );
}

// Ruta corta de una carpeta, como Word: «Escritorio » Libros » Fanfic» (solo en escritorio, el navegador no da rutas).
const rutaCorta = (path?: string) => (path ? path.split(/[\\/]/).filter(Boolean).slice(-4).join(" » ") : "");
const sinExt = (n: string) => n.replace(/\.(shks|shakes)$/i, "");
interface Carpeta { name: string; handle: any; path?: string }

// Proyectos (.shks) de una carpeta y de sus subcarpetas directas (al crear, cada proyecto va en su propia subcarpeta).
async function proyectosEn(dir: any): Promise<{ name: string; handle: any; sub?: string }[]> {
  const out: { name: string; handle: any; sub?: string }[] = [];
  for await (const e of dir.values()) {
    if (e.kind === "file" && /\.(shks|shakes)$/i.test(e.name)) out.push({ name: e.name, handle: e });
    else if (e.kind === "directory" && !e.name.startsWith(".")) {
      try { for await (const f of e.values()) if (f.kind === "file" && /\.(shks|shakes)$/i.test(f.name)) out.push({ name: f.name, handle: f, sub: e.name }); } catch { /* sin permiso: se salta */ }
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

type Vista = "home" | "new" | "open" | "folder" | Seccion;
const saludo = () => { const h = new Date().getHours(); return t(h < 12 ? "wl.morning" : h < 20 ? "wl.afternoon" : "wl.evening"); };

// Pantalla de inicio al estilo de Word: Inicio (plantillas + recientes), Nuevo (todas las plantillas), Abrir y Ajustes.
// Una plantilla abre el proyecto al momento, sin nombre ni carpeta: se guarda después (Ctrl+S) donde se quiera.
export function Welcome({ onOpen, onCancel, update, onUpdate }: { onOpen: (s: Session) => void; onCancel?: () => void; update: Update | null; onUpdate: (u: Update | null) => void }) {
  const [view, setView] = useState<Vista>("home");
  const [lang, setLang] = useState<string>(getLang()); // idioma en que se escribirá (corrector), no el de la interfaz
  const [recientes, setRecientes] = useState<Recent[]>([]);
  const [porDefecto, setPorDefecto] = useState<any>(null);
  const [pestana, setPestana] = useState<"files" | "folders">("files");
  const [carpeta, setCarpeta] = useState<Carpeta | null>(null);
  const [enCarpeta, setEnCarpeta] = useState<{ name: string; handle: any; sub?: string }[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { recentList().then(setRecientes); getProjectsDir().then((d) => setPorDefecto(d ?? null)).catch(() => {}); }, []);
  const PLANTILLAS = plantillas();

  // Carpetas recientes: donde están los proyectos recientes, y la carpeta predeterminada de Ajustes.
  const carpetas = useMemo(() => {
    const vistas = new Map<string, Carpeta>();
    if (porDefecto) vistas.set(porDefecto.path ?? porDefecto.name, { name: porDefecto.name, handle: porDefecto, path: porDefecto.path });
    for (const r of recientes) { const c = carpetaDe(r.handle); if (c && !vistas.has(c.path)) vistas.set(c.path, { name: c.name, handle: c, path: c.path }); }
    return [...vistas.values()];
  }, [recientes, porDefecto]);

  const ir = (v: Vista) => { setErr(""); setView(v); };
  function crear(p: Plantilla) {
    onOpen({ project: newProject(p.tipo, p.id === "blank" || p.tipo === "book" || p.tipo === "script" ? t("wl.untitled") : "", p.tpl, lang, p.formato), handle: null });
  }
  async function abrirReciente(r: { name: string; handle: any }) {
    setErr("");
    try {
      if ((await r.handle.requestPermission({ mode: "readwrite" })) !== "granted") return setErr(t("wl.errPermOpen", { n: r.name }));
      onOpen({ project: await readHandle(r.handle), handle: r.handle });
    } catch { setErr(t("wl.errOpen", { n: r.name })); }
  }
  async function abrirCarpeta(c: Carpeta) {
    setErr("");
    try {
      if ((await c.handle.requestPermission?.({ mode: "readwrite" })) === "denied") return setErr(t("wl.errPermOpen", { n: c.name }));
      setCarpeta(c); setEnCarpeta(null); setView("folder");
      setEnCarpeta(await proyectosEn(c.handle));
    } catch (x: any) { setEnCarpeta([]); setErr(t("wl.errFolderOpen", { e: x?.message ?? x })); }
  }
  async function examinar() {
    setErr("");
    try { const r = await pickProject(); if (r) onOpen({ project: r.project, handle: r.handle }); }
    catch (x) { if (!isAbort(x)) setErr(t("wl.errFile")); }
  }

  const tarjetas = (lista: Plantilla[]) => (
    <div className="plantillas">
      {lista.map((p) => (
        <button key={p.id} type="button" title={p.info} onClick={() => crear(p)}>
          <Miniatura p={p} />
          <strong>{p.nombre}</strong>
          {view === "new" && <small>{p.info}</small>}
        </button>
      ))}
    </div>
  );

  const listaRecientes = (
    <section className="recientes-box">
      <div className="ptabs" role="tablist">
        <button role="tab" aria-selected={pestana === "files"} className={pestana === "files" ? "on" : ""} onClick={() => setPestana("files")}>{t("wl.tabFiles")}</button>
        <button role="tab" aria-selected={pestana === "folders"} className={pestana === "folders" ? "on" : ""} onClick={() => setPestana("folders")}>{t("wl.tabFolders")}</button>
      </div>
      {pestana === "files" ? (
        recientes.length === 0 ? <p className="muted vacio">{t("wl.noRecent")}</p> : (
          <ul className="recientes" aria-label={t("wl.recent")}>
            <li className="cab" aria-hidden="true"><span>{t("wl.colName")}</span><span>{t("wl.colDate")}</span></li>
            {recientes.map((r) => (
              <li key={r.name + r.at}>
                <button type="button" onClick={() => abrirReciente(r)}>
                  <span className="ico doc" aria-hidden="true">S</span>
                  <span className="nom"><strong>{sinExt(r.name)}</strong>{r.handle?.path && <small>{rutaCorta(carpetaDe(r.handle)?.path)}</small>}</span>
                  <span className="fecha">{new Date(r.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                </button>
                <button type="button" className="x" aria-label={t("wl.removeRecent", { n: r.name })} title={t("wl.removeRecent.title")} onClick={() => recentRemove(r).then(() => setRecientes((l) => l.filter((x) => x !== r)))}>×</button>
              </li>
            ))}
          </ul>
        )
      ) : carpetas.length === 0 ? <p className="muted vacio">{t("wl.noFolders")}</p> : (
        <ul className="recientes">
          {carpetas.map((c) => (
            <li key={c.path ?? c.name}>
              <button type="button" onClick={() => abrirCarpeta(c)}>
                <span className="ico dir" aria-hidden="true" />
                <span className="nom"><strong>{c.name}</strong>{c.path && <small>{rutaCorta(c.path)}</small>}</span>
                {c.handle === porDefecto && <span className="fecha">{t("wl.defaultFolder")}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const nav = (v: Vista, ico: string, label: string, extra?: React.ReactNode) => (
    <button type="button" className={view === v || (v === "open" && view === "folder") ? "on" : ""} aria-current={view === v ? "page" : undefined} onClick={() => ir(v)}>
      <span className="nico" aria-hidden="true">{ico}</span><span>{label}</span>{extra}
    </button>
  );

  return (
    <div className="welcome">
      <nav className="wside" aria-label="Shakes">
        <div className="brand"><img src={import.meta.env.BASE_URL + "icon.png"} alt="" />Shakes</div>
        {nav("home", "⌂", t("wl.home"))}
        {nav("new", "+", t("wl.new"))}
        {nav("open", "▤", t("wl.openNav"))}
        {onCancel && <button type="button" onClick={onCancel}><span className="nico" aria-hidden="true">←</span><span>{t("wl.back")}</span></button>}
        <span className="spacer" />
        {nav("updates", "⟳", t("set.updates"), update && <span className="badge" title={t("up.available", { v: update.version, cur: "" })}>1</span>)}
        {nav("general", "⚙", t("wl.settings"))}
      </nav>
      <main className="wmain">
        {err && <p className="warn" role="alert">{err}</p>}
        {view === "home" && <>
          <h1>{saludo()}</h1>
          <section>
            <h2>{t("wl.new")}</h2>
            {tarjetas(PLANTILLAS.slice(0, EN_INICIO))}
            <div className="mas-link"><button type="button" className="link" onClick={() => ir("new")}>{t("wl.moreTpl")} →</button></div>
          </section>
          {listaRecientes}
        </>}
        {view === "new" && <>
          <h1>{t("wl.new")}</h1>
          <p className="muted">{t("wl.newHint")}</p>
          <label className="idioma">{t("wl.lang")}
            <select value={lang} onChange={(e) => setLang(e.target.value)}>
              {SPELL_LANGS.map((c) => [c, langName(c)]).sort((a, b) => a[1].localeCompare(b[1])).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </label>
          {tarjetas(PLANTILLAS)}
        </>}
        {view === "open" && <>
          <h1>{t("wl.openNav")}</h1>
          <div className="abrir">
            <div className="lugares">
              <button type="button" className="on"><span className="nico" aria-hidden="true">🕘</span>{t("wl.recent")}</button>
              <button type="button" onClick={examinar}><span className="nico" aria-hidden="true">📂</span>{t("wl.browse")}</button>
            </div>
            {listaRecientes}
          </div>
        </>}
        {view === "folder" && carpeta && <>
          <h1><button type="button" className="link" onClick={() => ir("open")} aria-label={t("wl.back")}>←</button> {carpeta.name}</h1>
          {carpeta.path && <p className="muted">{carpeta.path}</p>}
          {enCarpeta === null ? <p className="muted">{t("w.loading")}</p> : enCarpeta.length === 0 ? <p className="muted vacio">{t("wl.folderEmpty")}</p> : (
            <ul className="recientes">
              {enCarpeta.map((f) => (
                <li key={(f.sub ?? "") + f.name}>
                  <button type="button" onClick={() => abrirReciente(f)}>
                    <span className="ico doc" aria-hidden="true">S</span>
                    <span className="nom"><strong>{sinExt(f.name)}</strong>{f.sub && <small>{f.sub}</small>}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>}
        {view !== "home" && view !== "new" && view !== "open" && view !== "folder" && (
          <SettingsPanel update={update} onUpdate={onUpdate} seccion={view} onSeccion={(s) => setView(s)} />
        )}
      </main>
    </div>
  );
}
