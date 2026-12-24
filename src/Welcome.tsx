import { useEffect, useMemo, useState } from "react";
import { locales, recentList, recentRemove } from "./store";
import { activo, type Local } from "./locales";
import { confirmAsk } from "./dialog";
import type { Recent } from "./store";
import { newProject, templates } from "./tree";
import { abrirArchivo, isAbort, pickProject } from "./fileio";
import { getLang, t } from "./i18n";
import { motivo } from "./limites";
import type { Key } from "./i18n";
import { SPELL_LANGS, langName } from "./lenguas";
import { SettingsPanel } from "./SettingsPanel";
import type { Seccion } from "./SettingsPanel";
import { getProjectsDir } from "./settings";
import { carpetaDe } from "./tauriFs";
import { anotar } from "./diagnostico";
import { Icon } from "./ui/Icon";
import type { IconName } from "./ui/Icon";
import { Loading } from "./ui/States";
import { Tabs } from "./ui/Tabs";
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

// Miniatura: un libro encuadernado en tela, con un color por tipo de obra.
const TONOS: Record<string, number> = { book: 262, short: 200, poetry: 330, essay: 160, article: 30, diary: 45, letters: 10, script: 220, theatre: 350, comic: 280, audio: 185, saga: 245, universe: 300 };
function Miniatura({ p }: { p: Plantilla }) {
  if (p.id === "blank") return <span className="thumb blank" aria-hidden="true"><Icon name="add" /></span>;
  return <span className="thumb" aria-hidden="true" style={{ "--h": TONOS[p.id] ?? 262 } as React.CSSProperties}><span className="letra">{p.nombre.slice(0, 1)}</span></span>;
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
export function Welcome({ onOpen, onOpenLocal, onCancel, update, onUpdate }: { onOpen: (s: Session) => Promise<void>; onOpenLocal: (id: string) => Promise<void>; onCancel?: () => void; update: Update | null; onUpdate: (u: Update | null) => void }) {
  const [view, setView] = useState<Vista>("home");
  const [lang, setLang] = useState<string>(getLang()); // idioma en que se escribirá (corrector), no el de la interfaz
  const [recientes, setRecientes] = useState<Recent[]>([]);
  const [porDefecto, setPorDefecto] = useState<any>(null);
  const [pestana, setPestana] = useState<"files" | "folders">("files");
  const [carpeta, setCarpeta] = useState<Carpeta | null>(null);
  const [enCarpeta, setEnCarpeta] = useState<{ name: string; handle: any; sub?: string }[] | null>(null);
  const [err, setErr] = useState("");
  // Proyectos con texto que no está en ningún archivo. El que está abierto detrás de esta pantalla no se lista.
  const [sueltos, setSueltos] = useState<Local[]>([]);
  const verSueltos = () => locales.lista().then((l) => setSueltos(l.filter((x) => (x.pendiente || !x.archivo) && !(onCancel && x.projectId === activo())).sort((a, b) => b.modificado.localeCompare(a.modificado))), (e) => anotar("inicio.locales", e));
  useEffect(() => { void verSueltos(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { recentList().then(setRecientes); getProjectsDir().then((d) => setPorDefecto(d ?? null)); }, []);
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
    void onOpen({ project: newProject(p.tipo, p.id === "blank" || p.tipo === "book" || p.tipo === "script" ? t("wl.untitled") : "", p.tpl, lang, p.formato), handle: null });
  }
  const nombreDe = (l: Local) => l.titulo || t("wl.untitled");
  async function abrirSuelto(l: Local) {
    setErr("");
    try { await onOpenLocal(l.projectId); } catch (e) { anotar("inicio.local", e); setErr(t("wl.errLocal", { n: nombreDe(l) })); }
  }
  async function borrarSuelto(l: Local) {
    if (!(await confirmAsk(t("wl.borrarAsk", { n: nombreDe(l), p: l.palabras }), t("diag.borrar")))) return;
    await locales.quitar(l.projectId, !l.archivo).catch((e) => { anotar("inicio.borrar", e); setErr(t("err.noDatos")); });
    void verSueltos();
  }
  async function abrirReciente(r: { name: string; handle: any }) {
    setErr("");
    try {
      if ((await r.handle.requestPermission({ mode: "readwrite" })) !== "granted") return setErr(t("wl.errPermOpen", { n: r.name }));
      const x = await abrirArchivo(await r.handle.getFile(), r.handle);
      if (x) await onOpen(x);
    } catch (e) { anotar("inicio.reciente", e); setErr(t("wl.errOpen", { n: r.name })); }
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
    try { const r = await pickProject(); if (r) await onOpen({ project: r.project, handle: r.handle }); }
    catch (x) { anotar("inicio.abrir", x); if (!isAbort(x)) setErr(motivo(x, t("wl.errFile"))); }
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

  const listaSueltos = sueltos.length > 0 && (
    <section className="sueltos">
      <h2>{t("wl.sinArchivo")}</h2>
      <p className="muted">{t("wl.sinArchivo.d")}</p>
      <ul className="recientes" aria-label={t("wl.sinArchivo")}>
        {sueltos.map((l) => (
          <li key={l.projectId}>
            <button type="button" onClick={() => void abrirSuelto(l)}>
              <span className="ico doc" aria-hidden="true">{nombreDe(l).slice(0, 1)}</span>
              <span className="nom"><strong>{nombreDe(l)}</strong><small>{t("st.words", { n: l.palabras })}{l.archivo && ` · ${t("wl.faltaEscribir", { n: l.archivo })}`}</small></span>
              <span className="fecha">{new Date(l.modificado).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
            </button>
            <button type="button" className="borrar" aria-label={t("wl.borrar", { n: nombreDe(l) })} onClick={() => void borrarSuelto(l)}>{t("diag.borrar")}</button>
          </li>
        ))}
      </ul>
    </section>
  );

  const listaRecientes = (
    <section className="recientes-box">
      <Tabs className="seg" label={t("wl.recent")} value={pestana} onChange={(v) => setPestana(v as "files" | "folders")} items={[{ id: "files", label: t("wl.tabFiles") }, { id: "folders", label: t("wl.tabFolders") }]} />
      {pestana === "files" ? (
        recientes.length === 0 ? <p className="muted vacio">{t("wl.noRecent")}</p> : (
          <ul className="recientes" aria-label={t("wl.recent")}>
            <li className="cab" aria-hidden="true"><span>{t("wl.colName")}</span><span>{t("wl.colDate")}</span></li>
            {recientes.map((r) => (
              <li key={r.name + r.at}>
                <button type="button" onClick={() => abrirReciente(r)}>
                  <span className="ico doc" aria-hidden="true">{r.name.slice(0, 1)}</span>
                  <span className="nom"><strong>{sinExt(r.name)}</strong>{r.handle?.path && <small>{rutaCorta(carpetaDe(r.handle)?.path)}</small>}</span>
                  <span className="fecha">{new Date(r.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                </button>
                <button type="button" className="icon x" aria-label={t("wl.removeRecent", { n: r.name })} title={t("wl.removeRecent.title")} onClick={() => recentRemove(r).then(() => setRecientes((l) => l.filter((x) => x !== r)))}><Icon name="close" /></button>
              </li>
            ))}
          </ul>
        )
      ) : carpetas.length === 0 ? <p className="muted vacio">{t("wl.noFolders")}</p> : (
        <ul className="recientes">
          {carpetas.map((c) => (
            <li key={c.path ?? c.name}>
              <button type="button" onClick={() => abrirCarpeta(c)}>
                <span className="ico"><Icon name="folder" /></span>
                <span className="nom"><strong>{c.name}</strong>{c.path && <small>{rutaCorta(c.path)}</small>}</span>
                {c.handle === porDefecto && <span className="fecha">{t("wl.defaultFolder")}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const nav = (v: Vista, ico: IconName, label: string, extra?: React.ReactNode) => (
    <button type="button" className={view === v || (v === "open" && view === "folder") ? "on" : ""} aria-current={view === v ? "page" : undefined} onClick={() => ir(v)}>
      <Icon name={ico} /><span>{label}</span>{extra}
    </button>
  );

  return (
    <div className="welcome">
      <nav className="wside" aria-label="Shakes">
        <div className="brand"><img src={import.meta.env.BASE_URL + "icon.png"} alt="" />Shakes</div>
        {nav("home", "home", t("wl.home"))}
        {nav("new", "add", t("wl.new"))}
        {nav("open", "folder", t("wl.openNav"))}
        {onCancel && <button type="button" onClick={onCancel}><Icon name="back" /><span>{t("wl.back")}</span></button>}
        <span className="spacer" />
        {nav("updates", "refresh", t("set.updates"), update && <span className="badge" title={t("up.available", { v: update.version, cur: "" })}>1</span>)}
        {nav("general", "settings", t("wl.settings"))}
      </nav>
      <main className="wmain">
        {err && <p className="warn" role="alert">{err}</p>}
        {view === "home" && <>
          <h1>{saludo()}</h1>
          {/* Lo empezado va primero; sin nada empezado, primero las plantillas. */}
          {listaSueltos}
          {recientes.length > 0 && listaRecientes}
          <section>
            <h2>{t("wl.new")}</h2>
            {tarjetas(PLANTILLAS.slice(0, EN_INICIO))}
            <div className="mas-link"><button type="button" className="link" onClick={() => ir("new")}>{t("wl.moreTpl")}<Icon name="forward" /></button></div>
          </section>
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
              <button type="button" className="on"><Icon name="clock" />{t("wl.recent")}</button>
              <button type="button" onClick={examinar}><Icon name="folder" />{t("wl.browse")}</button>
            </div>
            {listaRecientes}
          </div>
        </>}
        {view === "folder" && carpeta && <>
          <h1 className="con-volver"><button type="button" className="icon" onClick={() => ir("open")} aria-label={t("wl.back")} title={t("wl.back")}><Icon name="back" /></button>{carpeta.name}</h1>
          {carpeta.path && <p className="muted">{carpeta.path}</p>}
          {enCarpeta === null ? <Loading text={t("w.loading")} /> : enCarpeta.length === 0 ? <p className="muted vacio">{t("wl.folderEmpty")}</p> : (
            <ul className="recientes">
              {enCarpeta.map((f) => (
                <li key={(f.sub ?? "") + f.name}>
                  <button type="button" onClick={() => abrirReciente(f)}>
                    <span className="ico doc" aria-hidden="true">{f.name.slice(0, 1)}</span>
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
