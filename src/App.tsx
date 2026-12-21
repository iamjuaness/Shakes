import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, Extension, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { BuscarOpc } from "./tree";
import { CARD_TYPES, FORMATOS, Card, Formato, Node, Project, templates, addChild, books, conTexto, formatoDe, esContenedor, esObra, applyTemplate, bookOf, countWords, find, firstScene, logWords, move, remove, replaceAll, restore, scenes, coincidencias, shift, snapshot, today, totalWords, update, wrapIn, writtenOn } from "./tree";
import { Analysis, CardForm, Corkboard, RelationMap, Timeline, Versions } from "./Views";
import { PanelBuscar, Resaltar, irA, repintar } from "./Buscar";
import Tree from "./TreeView";
import { desenlazar, enlazar } from "./relations";
import { BookMeta } from "./BookMeta";
import { DialogHost, ask, choose, confirmAsk } from "./dialog";
import { Ideas } from "./Ideas";
import { Contexto } from "./Contexto";
import { MetaEscena } from "./MetaEscena";
import { HistoriaPanel } from "./Historia";
import { leerHistoria, type Historia as DatosHistoria } from "./relato";
import { decidir, leerDecisiones, menciones as buscarMenciones } from "./menciones";
import { cambiar } from "./escena";
import { ajustar, claveDePosicion, posicionValida, type Posicion } from "./posicion";
import { leerSesiones, minutosDe, palabrasDe, terminar, type Sesion } from "./sesion";
import { ESPACIOS, espacioDe, preset, type Espacio } from "./espacios";
import { anadirIdea, cambiarEstado, leerIdeas, marcarConvertida, quitarIdea, tituloDe, vincular } from "./bandeja";
import { ejercicio } from "./ejercicios";
import { comoFichas, leerTerminos } from "./estilo";
import { ajustesDe, preajuste } from "./maqueta/ajustes";
import { controlPrevio, guardarPerfil, leerPerfiles, perfilesPara, quitarPerfil } from "./publicacion";
import { almacenIdb, idbGet, idbSet, recentAdd } from "./store";
import { PluginState, activeTheme, allSceneTemplates, allStructures, install, themeCss } from "./plugins";
import { PluginsPanel } from "./PluginsPanel";
import { SettingsPanel } from "./SettingsPanel";
import { LETRAS, getBackupDir, saveSettings, useSettings } from "./settings";
import { Ribbon } from "./Ribbon";
import type { Vista } from "./Ribbon";
import { Continua, Partida } from "./VistasEscritura";
import { Guia, Recorrido } from "./Guia";
import { modoDe, racha } from "./progreso";
import { ToolBar } from "./ToolBar";
import { canSavePick, pickProject, readHandle, saveProjectAs } from "./fileio";
import { copiaEn, esperaAutoguardado, guardador, type Marca } from "./guardado";
import type { Guardador } from "./guardado";
import { ExportKind, exportAs } from "./exporting";
import { Paleta } from "./Paleta";
import { EXTRAS, ParrafoActual, comentariosEnTexto, comentarSeleccion, filaTabla, insertarImagen, insertarNota, insertarTabla } from "./editorExtra";
import { RevisionPanel } from "./PanelRevision";
import { EditorialPanel } from "./Editorial";
import { leerEditorial } from "./pasadas";
import type { Comentario } from "./revision";
import { importDoc } from "./importing";
import { compareVersions, type Update } from "./update";
import { Key, t, tr } from "./i18n";
import { SPELL_LANGS, langName, ortografia } from "./spell";
import { ESSENTIAL, ESSENTIAL_NEW, RETIRED, TOOLS, catalog } from "../plugins/index";
import type { ToolHost, ToolPlugin } from "./pluginApi";
import { loadTool } from "./extTools";

// La maquetación (composición, fuentes y PDF) se carga al abrir su pestaña.
const MaquetaPanel = lazy(() => import("./Maqueta").then((m) => ({ default: m.MaquetaPanel })));

type Tab = string; // pestaña fija o id de una herramienta con Panel
const TABS = ["guide", "book", "layout", "cork", "cards", "timeline", "map", "style", "search", "review", "versions", "historia"] as const; // pestañas fijas; su texto es t("tab.<id>")

// Tipo de párrafo de guion (data-sp="heading|action|character|…"). Vive en el núcleo para que el texto lo conserve
// aunque el plugin Guion no esté cargado; el formato y las teclas los pone el plugin.
const SpAttr = Extension.create({
  name: "spAttr",
  addGlobalAttributes: () => [{ types: ["paragraph"], attributes: { sp: { default: null, parseHTML: (el) => el.getAttribute("data-sp"), renderHTML: (a) => (a.sp ? { "data-sp": a.sp } : {}) } } }],
});

// Poesía: Intro = verso nuevo (salto de línea); Intro en un verso vacío = estrofa nueva (párrafo).
const Verso = Extension.create({
  name: "verso",
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { $from, empty } = this.editor.state.selection;
        if (!empty || $from.parent.type.name !== "paragraph" || !$from.parent.textContent) return false;
        if ($from.nodeBefore?.type.name === "hardBreak") return this.editor.chain().deleteRange({ from: $from.pos - 1, to: $from.pos }).splitBlock().run();
        return this.editor.commands.setHardBreak();
      },
    };
  },
});

const guion = (f?: Formato) => !!f && FORMATOS[f].base === "script"; // los guiones no llevan notas, imágenes ni tablas

// `lang`: idioma de la obra; null = sin corrector. El corrector del navegador se apaga (lo sustituye el nuestro, en el idioma del libro).
// `formato`: tipo de obra (la poesía cambia el Intro; el resto lo usan los plugins y el CSS).
// `compacto`: en vista continua o dividida, sin paneles laterales de herramientas ni foco automático.
// `onEditor`: avisa del editor creado (y de null al destruirse); lo usa el panel Buscar.
function SceneEditor({ html, onChange, tools, host, lang, formato, comentarios, onComentario, compacto, onEditor }: { html: string; onChange: (html: string) => void; tools: ToolPlugin[]; host: ToolHost; lang: string | null; formato?: Formato; comentarios: Comentario[]; onComentario: (cita: string, texto: string) => void; compacto?: boolean; onEditor?: (e: Editor | null) => void }) {
  const hostRef = useRef(host);
  hostRef.current = host;
  // Fichas y términos de la hoja de estilo: el corrector no los marca. Se recalcula solo si cambian.
  const paraCorrector = useMemo(() => [...host.project.cards, ...comoFichas(leerTerminos(host.project.ext))], [host.project.cards, host.project.ext?.estilo]);
  const correctorRef = useRef(paraCorrector);
  correctorRef.current = paraCorrector;
  const notasRef = useRef(comentarios);
  notasRef.current = comentarios;
  const editor = useEditor({
    extensions: [StarterKit, SpAttr, Resaltar, ParrafoActual, ...(guion(formato) ? [] : EXTRAS), comentariosEnTexto(() => notasRef.current), ...(formato === "poetry" ? [Verso] : []), ...(lang ? [ortografia(lang, () => correctorRef.current, (m) => hostRef.current.notify(m))] : []), ...tools.flatMap((t) => t.extensions?.(() => hostRef.current) ?? [])],
    content: html,
    autofocus: compacto ? false : "end",
    editorProps: { attributes: { spellcheck: "false", lang: host.bookLang, role: "textbox", "aria-multiline": "true", "aria-label": t("a11y.texto") } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  useEffect(() => { if (!editor || !onEditor) return; onEditor(editor); return () => onEditor(null); }, [editor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (editor) tools.forEach((t) => t.refresh?.(editor)); }, [editor, host.cards]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (editor) editor.view.dispatch(editor.state.tr); }, [editor, comentarios.map((c) => c.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const btn = (label: string, title: string, active: boolean, run: () => void) => (
    <button key={title} title={title} className={active ? "on" : ""} onMouseDown={(e) => { e.preventDefault(); run(); }}>{label}</button>
  );
  const c = () => editor!.chain().focus();
  return (
    <>
      {editor && (
        <div className="format">
          {btn("B", t("fmt.bold"), editor.isActive("bold"), () => c().toggleBold().run())}
          {btn("I", t("fmt.italic"), editor.isActive("italic"), () => c().toggleItalic().run())}
          <span className="sep" />
          {btn("H1", t("fmt.h1"), editor.isActive("heading", { level: 1 }), () => c().toggleHeading({ level: 1 }).run())}
          {btn("H2", t("fmt.h2"), editor.isActive("heading", { level: 2 }), () => c().toggleHeading({ level: 2 }).run())}
          <span className="sep" />
          {btn("•", t("fmt.list"), editor.isActive("bulletList"), () => c().toggleBulletList().run())}
          {btn("❝", t("fmt.quote"), editor.isActive("blockquote"), () => c().toggleBlockquote().run())}
          {btn("⁂", t("fmt.sep"), false, () => c().setHorizontalRule().run())}
          {!guion(formato) && <>
            <span className="sep" />
            {btn("¹", t("fmt.nota"), false, () => void insertarNota(editor))}
            {btn("🖼", t("fmt.img"), false, () => void insertarImagen(editor, host.notify))}
            {btn("▦", t("fmt.tabla"), false, () => insertarTabla(editor))}
            {editor.isActive("table") && <>
              {btn(t("fmt.t.mas"), t("fmt.t.mas"), false, () => filaTabla(editor, "mas"))}
              {btn(t("fmt.t.menos"), t("fmt.t.menos"), false, () => filaTabla(editor, "menos"))}
              {btn(t("fmt.t.masCol"), t("fmt.t.masCol"), false, () => filaTabla(editor, "masCol"))}
              {btn(t("fmt.t.menosCol"), t("fmt.t.menosCol"), false, () => filaTabla(editor, "menosCol"))}
              {btn(t("fmt.t.quitar"), t("fmt.t.quitar"), false, () => filaTabla(editor, "quitar"))}
            </>}
          </>}
          {btn("💬", t("fmt.comentar"), false, () => void comentarSeleccion(editor, onComentario, host.notify))}
          <span className="sep" />
          {btn("↶", t("fmt.undo"), false, () => c().undo().run())}
          {btn("↷", t("fmt.redo"), false, () => c().redo().run())}
        </div>
      )}
      <div className={`editor-row fmt-${formato ?? "novel"}`}>
        <EditorContent editor={editor} className="editor" />
        {editor && !compacto && tools.map((t) => t.Overlay && <t.Overlay key={t.id} editor={editor} host={host} />)}
      </div>
    </>
  );
}

// `hidden`: la pantalla de inicio está encima (Nuevo…); App sigue montada para no perder el estado ni el autoguardado.
export default function App({ initial, handle: savedHandle, granted, onNew, onClose, update: info, onUpdate, hidden = false }: { initial: Project; handle: any; granted: boolean; onNew: () => void; onClose: () => void; update: Update | null; onUpdate: (u: Update | null) => void; hidden?: boolean }) {
  const [project, setProject] = useState<Project>(initial);
  const proyRef = useRef(project);
  proyRef.current = project;
  const { book, cards, goal } = project;
  const setBook = (f: (b: Node) => Node) => setProject((p) => ({ ...p, book: f(p.book) }));
  const setCards = (f: (c: Card[]) => Card[]) => setProject((p) => ({ ...p, cards: f(p.cards) }));
  // Se vuelve a lo último que se abrió (no al primer capítulo): retomar donde se dejó.
  const [selected, setSel] = useState<string>(() => (initial.last && find(book, initial.last) ? initial.last : firstScene(book)?.id ?? book.id));
  const setSelected = (id: string) => { setSel(id); setProject((p) => (p.last === id ? p : { ...p, last: id })); };
  const [ambito, setAmbito] = useState<"libro" | "todo">("libro"); // en una saga/universo: vistas y exportación del libro actual o de todo
  const [cardId, setCardId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("book");
  const [buscar, setBuscar] = useState<{ reemplazo: boolean; k: number } | null>(null); // panel Buscar abierto
  const editorActivo = useRef<Editor | null>(null);
  const pendiente = useRef<number | null>(null); // coincidencia que elegir cuando se abra el capítulo
  // Posición de trabajo (cursor por capítulo y espacio): vive en IndexedDB, fuera del proyecto, para no escribir el archivo al mover el cursor.
  const posicion = useRef<Posicion>({ cursor: {} });
  const posCargada = useRef(false);
  const selRef = useRef(selected);
  selRef.current = selected;
  const posTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const claveActual = () => { const id = proyRef.current.file?.projectId; return id ? claveDePosicion(id) : null; };
  const guardarPosicion = () => {
    clearTimeout(posTimer.current);
    posTimer.current = setTimeout(() => { const k = claveActual(); if (k && posCargada.current) idbSet(k, posicion.current).catch(() => {}); }, 500);
  };
  const restaurarCursor = (e: Editor) => {
    const c = ajustar(posicion.current.cursor[selRef.current], e.state.doc.content.size);
    if (c) e.chain().setTextSelection(c).scrollIntoView().run();
  };
  const alEditor = (e: Editor | null) => {
    editorActivo.current = e;
    if (!e) return;
    const n = pendiente.current;
    pendiente.current = null;
    e.on("selectionUpdate", ({ editor }) => {
      const { from, to } = editor.state.selection;
      posicion.current.cursor[selRef.current] = { from, to };
      guardarPosicion();
    });
    setTimeout(() => { if (n === null) { restaurarCursor(e); repintar(e); } else irA(e, n); }, 30); // tras el autofoco del editor recién creado
  };
  const [rev, setRev] = useState(0); // fuerza recrear el editor cuando el texto cambia desde fuera (reemplazar, restaurar)
  const settings = useSettings();
  const [focus, setFocus] = useState(false);
  const [ideasAbiertas, setIdeasAbiertas] = useState(false);
  const [panel, setPanel] = useState(false); // panel contextual (espacio Consulta)
  // Sesión de escritura: opcional, sin meta obligatoria. Solo vive mientras la app está abierta; al terminar queda en project.ext.sesiones.
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [, tic] = useState(0);
  useEffect(() => { if (!sesion) return; const id = setInterval(() => tic((x) => x + 1), 30_000); return () => clearInterval(id); }, [sesion]);
  async function iniciarSesion() {
    const m = await ask(t("ses.meta"), "");
    if (m === null) return;
    const meta = parseInt(m, 10);
    setSesion({ inicio: new Date().toISOString(), palabras0: totalWords(book), ...(meta > 0 ? { meta } : {}) });
  }
  function terminarSesion() {
    if (!sesion) return;
    const r = terminar(leerSesiones(project.ext), sesion, new Date(), totalWords(book));
    setProject((p) => ({ ...p, ext: { ...p.ext, sesiones: r.historial } }));
    setSesion(null);
    flash(t("ses.fin", { m: r.registro.minutos, n: r.registro.palabras }));
  }
  const [vista, setVista] = useState<Vista>("normal");
  const [fileName, setFileName] = useState("");
  const [status, setStatus] = useState("");
  const [warn, setWarn] = useState("");
  const flash = (m: string) => { setWarn(m); setTimeout(() => setWarn((w) => (w === m ? "" : w)), 6000); }; // avisos de plugins: se borran solos
  const handle = useRef<any>(granted ? savedHandle : null);
  const [pending, setPending] = useState<any>(savedHandle && !granted ? savedHandle : null); // handle que falta autorizar tras reiniciar
  useEffect(() => { if (handle.current) { setFileName(handle.current.name); vigilar(); } }, []);

  // Escritura en el archivo: en serie y sin pisar lo que haya cambiado fuera (otro equipo, la nube).
  const guarda = useRef<Guardador | null>(null);
  const [conflicto, setConflicto] = useState(false);
  function vigilar() { // se llama al abrir: la marca de partida es la del archivo recién leído
    const h = handle.current;
    if (h && guarda.current?.h !== h) {
      // solo el archivo de la sesión anterior arrastra la marca guardada; uno recién elegido toma la actual
      const previo = h === savedHandle ? idbGet<(Marca & { name: string }) | null>("visto").then((v) => (v?.name === h.name ? { m: v!.m, h: v!.h } : undefined), () => undefined) : undefined;
      guarda.current = guardador(h, previo, (m) => idbSet("visto", { name: h.name, ...m }).catch(() => {}), almacenIdb);
    }
    return guarda.current!;
  }
  async function aDisco(p: Project, forzar = false) {
    const ok = await vigilar().guardar(p, forzar);
    setConflicto(!ok);
    return ok;
  }
  // El archivo cambió fuera: se carga el del disco o se guarda el propio; la otra versión queda en Versiones.
  async function resolver(usar: "disco" | "mio") {
    try {
      const d = await readHandle(handle.current);
      if (usar === "disco") {
        const versions = snapshot({ ...d, book: project.book, cards: project.cards }, t("snap.mine")).versions;
        if (!(await aDisco({ ...d, versions }, true))) return;
        load({ ...d, versions }, handle.current.name);
      } else {
        const p = { ...project, versions: snapshot({ ...project, book: d.book, cards: d.cards }, t("snap.disk")).versions };
        if (await aDisco(p, true)) setProject(p);
      }
    } catch { setWarn(t("w.file")); }
  }

  // Copia diaria en la carpeta de copias (Ajustes), si hubo cambios desde la anterior.
  const actual = useRef(project);
  actual.current = project;
  const copiado = useRef<Project | null>(null);
  async function copiar() {
    const p = actual.current, dir = await getBackupDir();
    if (!dir || copiado.current === p) return;
    try {
      if ((await dir.queryPermission({ mode: "readwrite" })) !== "granted") return flash(t("w.backupPerm"));
      await copiaEn(dir, p, today());
      copiado.current = p;
    } catch { flash(t("w.backup")); }
  }
  useEffect(() => {
    const primera = setTimeout(copiar, 60_000), cada = setInterval(copiar, 10 * 60_000);
    return () => { clearTimeout(primera); clearInterval(cada); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Autoguardado (600 ms tras el último cambio, y como mucho 3 s tras el primero sin guardar): IndexedDB siempre; archivo si hay uno
  // autorizado. Los fallos se muestran, no se tragan.
  const sinGuardar = useRef<number | null>(null); // cuándo se hizo el primer cambio aún sin guardar
  useEffect(() => {
    sinGuardar.current ??= Date.now();
    const timer = setTimeout(async () => {
      sinGuardar.current = null;
      try { await idbSet("project", project); setWarn(""); }
      catch { setWarn(t("w.idb")); }
      if (!handle.current) return;
      try { if (await aDisco(project)) setStatus(t("st.saved", { t: new Date().toLocaleTimeString() })); }
      catch { setWarn(t("w.file")); }
    }, esperaAutoguardado(sinGuardar.current, Date.now()));
    return () => clearTimeout(timer);
  }, [project]);

  // Copia automática (intervalo en Ajustes) si hubo cambios (el libro es inmutable: basta comparar referencias).
  useEffect(() => {
    if (!settings.copyMinutes) return;
    const id = setInterval(() => setProject((p) => (p.versions[0]?.book === p.book ? p : snapshot(p, t("snap.auto"), true))), settings.copyMinutes * 60_000);
    return () => clearInterval(id);
  }, [settings.copyMinutes]);

  async function reconnect() {
    try {
      if ((await pending.requestPermission({ mode: "readwrite" })) === "granted") {
        handle.current = pending;
        vigilar();
        setFileName(pending.name);
        setPending(null);
        setProject((p) => ({ ...p }));
      }
    } catch {}
  }

  // Plugins: globales de la app (no van en el .shks). Su tema se inyecta como <style> al final del <head>.
  const [plug, setPlug] = useState<PluginState>({ plugins: [], theme: null });
  const plugLoaded = useRef(false);
  useEffect(() => {
    // Primera vez (sin marca `seeded`, aunque haya un estado vacío guardado): se instalan los esenciales que falten; el resto queda en «Disponibles».
    // Instalaciones de antes de las herramientas externas: tenían la herramienta compilada en la app; ahora se les da su código del catálogo.
    // Los plugins que trae la app se actualizan solos si la app trae una versión más nueva; los retirados (su función pasó al núcleo) se quitan.
    const migrate = (s: PluginState): PluginState => ({ ...s, plugins: s.plugins.filter((p) => !RETIRED.includes(p.id)).map((p) => {
      const c = p.tool && !TOOLS.some((x) => x.id === p.tool) ? catalog.find((x) => x.id === p.id) : undefined;
      return c?.code && (!p.code || compareVersions(c.version, p.version) > 0) ? { ...p, version: c.version, main: c.main, code: c.code } : p;
    }) });
    // Esenciales nuevos: se instalan una sola vez en instalaciones antiguas (si luego se quitan, no vuelven).
    const nuevos = (s: PluginState): PluginState => { const ids = ESSENTIAL_NEW.filter((id) => !s.offered?.includes(id)); return ids.length ? { ...s, offered: [...(s.offered ?? []), ...ids], plugins: [...s.plugins, ...catalog.filter((c) => ids.includes(c.id) && !s.plugins.some((p) => p.id === c.id))] } : s; };
    const seed = (s: PluginState): PluginState => migrate(nuevos(s.seeded ? s : { ...s, seeded: true, plugins: [...s.plugins, ...catalog.filter((c) => ESSENTIAL.includes(c.id) && !s.plugins.some((p) => p.id === c.id))] }));
    idbGet<PluginState>("plugins").then((s) => { plugLoaded.current = true; setPlug(seed(s ?? { plugins: [], theme: null })); })
      .catch(() => setPlug(seed({ plugins: [], theme: null }))); // no se pudo leer: esenciales en memoria, sin sobrescribir lo guardado
  }, []);
  useEffect(() => {
    if (plugLoaded.current) idbSet("plugins", plug).catch(() => setWarn(t("w.plugins")));
    let el = document.getElementById("shakes-plugin-theme");
    if (!el) { el = document.createElement("style"); el.id = "shakes-plugin-theme"; document.head.appendChild(el); }
    el.textContent = themeCss(activeTheme(plug));
  }, [plug]);
  // Un proyecto con guion necesita el plugin Guion (formato y teclas): viene con la app, se instala solo.
  const hayGuion = books(book).some((b) => b.kind === "script");
  useEffect(() => {
    const c = catalog.find((x) => x.id === "guion");
    if (hayGuion && c && plugLoaded.current && !plug.plugins.some((p) => p.id === "guion")) setPlug((s) => install(s, c));
  }, [hayGuion, plug]);
  const structures = [...templates(), ...allStructures(plug)];
  const sceneTpls = allSceneTemplates(plug);
  const tools = [ // herramientas instaladas: las incluidas en la app y las externas (código guardado con el plugin)
    ...TOOLS.filter((x) => plug.plugins.some((p) => p.tool === x.id)),
    ...plug.plugins.filter((p) => p.code && !TOOLS.some((x) => x.id === p.tool)).flatMap((p) => loadTool(p) ?? []),
  ];
  const toolName = (x: ToolPlugin) => tr("tool." + x.id, x.name);
  const espacio = espacioDe({ tab, focus, vista, panel });
  const irAEspacio = (e: Espacio) => {
    const p = preset(e);
    if (!tabs.some((x) => x.id === p.tab)) return;
    setTab(p.tab); setFocus(p.focus); setVista(p.vista); setPanel(p.panel);
  };
  useEffect(() => {
    const k = claveActual();
    if (!k) return;
    idbGet<unknown>(k).then((x) => {
      posicion.current = posicionValida(x);
      posCargada.current = true;
      if (editorActivo.current) restaurarCursor(editorActivo.current);
      const e = posicion.current.espacio as Espacio | undefined;
      if (e && e !== "review" && ESPACIOS.includes(e)) irAEspacio(e);
    }).catch(() => { posCargada.current = true; });
  }, [project.file?.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!posCargada.current || !espacio || posicion.current.espacio === espacio) return;
    posicion.current.espacio = espacio;
    guardarPosicion();
  }, [espacio]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabs = [
    ...[...TABS, "plugins" as const].map((k) => ({ id: k as string, label: t(`tab.${k}`) })),
    ...tools.filter((x) => x.Panel && modoDe(x.id)).map((x) => ({ id: x.id, label: toolName(x) })), // herramientas que tienen sitio en un modo
  ];
  const ToolPanel = tools.find((x) => x.id === tab)?.Panel;
  useEffect(() => { if (tab === "search") { setTab("book"); setBuscar((b) => ({ reemplazo: false, k: (b?.k ?? 0) + 1 })); } }, [tab]); // «Buscar» ya no es pestaña: es el panel lateral

  function load(p: Project, name: string) {
    setFileName(name);
    setProject(p);
    setSel(p.last && find(p.book, p.last) ? p.last : firstScene(p.book)?.id ?? p.book.id);
    setCardId(null);
    setRev((r) => r + 1);
  }

  async function openFile() {
    try {
      const r = await pickProject();
      if (!r) return;
      // lo último escrito (<600 ms) no se pierde al cambiar de archivo; si no se pudo guardar (cambio externo, error), se pregunta
      if (handle.current && !(await aDisco(project).catch(() => false)) && !(await confirmAsk(t("d.closeFail")))) return;
      handle.current = r.handle;
      vigilar();
      setPending(null);
      idbSet("handle", r.handle).catch(() => {});
      if (r.handle) recentAdd(r.handle);
      load(r.project, r.name);
    } catch { setWarn(t("w.invalid")); }
  }

  // Guarda ya (sin esperar al autoguardado de 600 ms); sin archivo asociado abre Guardar como…
  async function saveNow() {
    if (!handle.current) return void (await saveAs());
    try { if (!(await aDisco(project))) return; setStatus(t("st.saved", { t: new Date().toLocaleTimeString() })); recentAdd(handle.current); }
    catch { setWarn(t("w.file")); }
  }

  // Guarda y vuelve a la pantalla de inicio. Sin archivo, cerrar borraría el proyecto (solo vive en el navegador): se ofrece Guardar como.
  async function cerrar() {
    if (!handle.current) {
      const i = await choose(t("d.noFile"), [t("d.noFile.save"), t("d.noFile.close")]);
      if (i === null) return;
      if (i === 0) { await saveAs(); if (!handle.current && canSavePick()) return; } // sin selector, Guardar como descarga el .shks: ya se puede cerrar
    }
    try {
      if (handle.current) { if (!(await aDisco(project))) return; recentAdd(handle.current); }
    } catch { if (!(await confirmAsk(t("d.closeFail")))) return; }
    await copiar();
    onClose();
  }

  async function saveAs() {
    try {
      const r = await saveProjectAs(project, book.title);
      if (!r) return;
      if (!r.handle) return setStatus(t("st.downloaded", { t: new Date().toLocaleTimeString() }));
      handle.current = r.handle;
      vigilar();
      setFileName(r.handle.name);
      setPending(null);
      idbSet("handle", r.handle).catch(() => {});
      recentAdd(r.handle);
      setConflicto(false);
      // Proyecto recién creado («Sin título»): toma el nombre del archivo, como en Word. Copia nueva = dispara el autoguardado.
      const nombre = r.handle.name.replace(/\.(shks|shakes)$/i, "");
      setProject((p) => (p.book.title === t("wl.untitled") && nombre ? { ...p, book: { ...p.book, title: nombre } } : { ...p }));
    } catch { setWarn(t("w.file")); }
  }

  // Progreso diario: se anotan las palabras totales del día (la 1ª vez como inicio).
  useEffect(() => {
    setProject((p) => { const l = logWords(p.log, today(), totalWords(p.book)); return l === p.log ? p : { ...p, log: l }; });
  }, [book]);

  // Atajos: Ctrl+S/Shift+S/N/O/F/, y Esc (salir de concentración). `keys` guarda siempre las funciones del último render.
  const keys = useRef<Record<string, () => void>>({});
  keys.current = { s: saveNow, S: saveAs, n: onNew, o: openFile, f: () => setBuscar((b) => ({ reemplazo: false, k: (b?.k ?? 0) + 1 })), h: () => setBuscar((b) => ({ reemplazo: true, k: (b?.k ?? 0) + 1 })), ",": () => setTab("settings"), I: () => setIdeasAbiertas(true) };
  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (hiddenRef.current) return;
      if (e.key === "Escape") return setFocus(false);
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.shiftKey && ["s", "i"].includes(e.key.toLowerCase()) ? e.key.toUpperCase() : e.key.toLowerCase();
      const run = keys.current[k];
      if (run) { e.preventDefault(); run(); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const current = find(book, selected);
  const libro = bookOf(book, selected);
  const cambiarIdeas = (f: (x: ReturnType<typeof leerIdeas>) => ReturnType<typeof leerIdeas>) => setProject((p) => ({ ...p, ext: { ...p.ext, ideas: f(leerIdeas(p.ext)) } }));
  // Una idea pasa a ser un capítulo nuevo o una ficha sin copiar el texto a mano; la idea queda marcada como lista.
  const convertirIdea = async (id: string, tipo: "escena" | "ficha") => {
    const idea = leerIdeas(project.ext).find((i) => i.id === id);
    if (!idea) return;
    const titulo = tituloDe(idea.texto);
    if (tipo === "escena") {
      const raiz = libro ?? book;
      const [b, hijo] = addChild(book, raiz.id);
      if (!hijo) return setStatus(t("idea.sinEscena"));
      const html = "<p>" + idea.texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n+/g, "</p><p>") + "</p>";
      setProject((p) => ({ ...p, book: update(b, hijo.id, (n) => ({ ...n, title: titulo, content: html })), ext: { ...p.ext, ideas: marcarConvertida(leerIdeas(p.ext), id, "escena", hijo.id) } }));
      setSelected(hijo.id); setTab("book");
    } else {
      const i = await choose(t("idea.tipoFicha"), CARD_TYPES.map((k) => t(`types.${k}` as "types.character")));
      if (i === null) return;
      const c: Card = { id: crypto.randomUUID(), type: CARD_TYPES[i], name: titulo, notes: idea.texto };
      setProject((p) => ({ ...p, cards: [...p.cards, c], ext: { ...p.ext, ideas: marcarConvertida(leerIdeas(p.ext), id, "ficha", c.id) } }));
      setCardId(c.id); setTab("cards");
    }
  };
  const scope = esContenedor(book.kind) && ambito === "libro" && libro ? libro : book; // raíz sobre la que trabajan corcho, línea, estilo y exportación
  const card = cards.find((c) => c.id === cardId);
  const words = totalWords(book);
  const patchCard = (id: string, patch: Partial<Card>) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const openScene = (id: string) => { setSelected(id); setTab("book"); };
  const bookLang = project.lang || settings.lang; // proyectos antiguos sin idioma: el de la interfaz
  const spellLang = settings.spell && SPELL_LANGS.includes(bookLang) ? bookLang : null;
  const langs = [...new Set([...SPELL_LANGS, bookLang])].map((c) => [c, langName(c)]).sort((a, b) => a[1].localeCompare(b[1]));
  const preajusteDe = (guardado: Record<string, unknown> | undefined, id: string) => preajuste(ajustesDe(guardado), id);
  // Antes de exportar se muestran los problemas del control previo; un error de exportación no toca el proyecto.
  const exportar = async (k: ExportKind, maqueta: Record<string, unknown> | undefined = project.ext?.maqueta?.[scope.id]) => {
    if (k !== "tex") {
      const ps = controlPrevio(scope, k, settings.lang === "en");
      if (ps.length && !(await confirmAsk(t("pub.previo", { n: ps.length, l: ps.map((x) => "• " + x.mensaje).join("\n") })))) return;
    }
    return exportAs(k, scope, bookLang, maqueta).then((n) => { if (n) setStatus(t("st.exported", { n })); }, (e) => { console.error(e); flash(t("w.export") + ": " + String(e?.message ?? e)); });
  };
  const host: ToolHost = { project, scope, setProject, openScene, notify: setStatus, t: (k, v) => t(k as Key, v), lang: settings.lang, bookLang, current, cards, addCard: (c) => setCards((cs) => [...cs, c]), patchCard, openCard: (id) => { setCardId(id); setTab("cards"); } };

  async function replaceEverywhere(q: string, r: string, o: BuscarOpc = {}) {
    const hits = coincidencias(book, q, o, Infinity);
    const n = hits.length;
    if (!n || !(await confirmAsk(t("d.replace", { n, s: new Set(hits.map((h) => h.scene.id)).size, r })))) return;
    const [b] = replaceAll(book, q, r, o);
    setProject((p) => ({ ...snapshot(p, t("snap.beforeReplace"), true), book: b }));
    setRev((v) => v + 1);
    setStatus(t("st.replaced", { n }));
  }

  // El proyecto actual pasa a ser el primer libro de una saga (o la saga, una parte de un universo). Antes se guarda una copia.
  async function convertir() {
    const kind = book.kind === "book" ? "saga" : "universe";
    const name = await ask(kind === "saga" ? t("d.sagaName") : t("d.universeName"), kind === "saga" ? t("d.sagaDef", { t: book.title }) : t("d.universeDef", { t: book.title }));
    if (!name?.trim()) return;
    setProject((p) => ({ ...snapshot(p, kind === "saga" ? t("snap.beforeSaga") : t("snap.beforeUniverse"), true), book: wrapIn(p.book, kind, name.trim()) }));
    setAmbito("libro");
  }

  async function addTemplate() {
    const i = await choose(t("d.addStructure"), structures.map((x) => x.name));
    if (i !== null) setBook((b) => applyTemplate(b, structures[i]));
  }

  async function addSceneTemplate() {
    if (!current || !conTexto(current.kind)) return;
    const i = await choose(t("d.insertTpl"), sceneTpls.map((x) => (x.genre ? `${x.name} · ${x.genre}` : x.name)));
    if (i === null) return;
    setBook((b) => update(b, current.id, (n) => ({ ...n, content: (n.content ?? "") + sceneTpls[i].html })));
    setRev((v) => v + 1);
  }

  const editorDe = (nodo: Node, compacto = vista !== "normal") => (
    <SceneEditor
      onEditor={nodo.id === current?.id ? alEditor : undefined}
      key={[nodo.id, rev, bookLang, settings.spell, compacto, ...tools.map((x) => x.id)].join()} // las extensiones se fijan al crear el editor: otro idioma o plugin = editor nuevo
      html={nodo.content ?? ""}
      tools={tools}
      host={nodo.id === current?.id ? host : { ...host, current: nodo }}
      lang={spellLang}
      formato={formatoDe(book, nodo.id)}
      comentarios={((project.ext?.comentarios ?? []) as Comentario[]).filter((c) => c.cap === nodo.id && !c.hecho)}
      onComentario={(cita, texto) => setProject((p) => ({ ...p, ext: { ...p.ext, comentarios: [...(p.ext?.comentarios ?? []), { id: crypto.randomUUID(), cap: nodo.id, cita, texto, autor: book.meta?.author ?? "", fecha: new Date().toISOString() }] } }))}
      onChange={(html) => setBook((b) => update(b, nodo.id, (n) => ({ ...n, content: html })))}
      compacto={compacto}
    />
  );

  const editable = !!current && conTexto(current.kind);
  const menc = editable ? buscarMenciones(current!, cards, leerDecisiones(project.ext)) : [];
  const sceneCards = menc.filter((m) => !m.ambigua).map((m) => m.card);
  const pendientes = menc.filter((m) => m.ambigua);
  const decidirMencion = (fichaId: string, v: "si" | "no") => setProject((p) => ({ ...p, ext: { ...p.ext, menciones: decidir(leerDecisiones(p.ext), current!.id, fichaId, v) } }));
  const dayWords = writtenOn(project.log, today());
  const enRacha = racha(project.log, project.dailyGoal, project.ext?.metas?.libres, today());

  return (
    <div className={`app ${settings.arbol ? "" : "sin-arbol"} ${focus ? "focus" : ""} ${settings.quiet ? "quiet" : ""} ${(settings.ocultar ?? []).map((k) => "sin-" + k).join(" ")} ${settings.foco ? "foco-parrafo" : ""} ${settings.sencillo ? "sencilla" : ""}`}
      style={{ "--sidebar-w": settings.anchoArbol + "px", "--editor-size": settings.fontSize + "px", "--editor-width": settings.width + "px", "--editor-lh": settings.interlineado, "--editor-ls": settings.espaciado + "em", ...(LETRAS[settings.letra] ? { "--editor-font": LETRAS[settings.letra] } : {}) } as React.CSSProperties}>
      <DialogHost />
      <a className="saltar" href="#texto" onClick={(e) => { e.preventDefault(); editorActivo.current?.commands.focus(); }}>{t("a11y.saltar")}</a>
      {ideasAbiertas && !hidden && <Ideas ideas={leerIdeas(project.ext)} onClose={() => setIdeasAbiertas(false)}
        onAdd={(x) => setProject((p) => ({ ...p, ext: { ...p.ext, ideas: anadirIdea(leerIdeas(p.ext), x) } }))}
        onRemove={(id) => setProject((p) => ({ ...p, ext: { ...p.ext, ideas: quitarIdea(leerIdeas(p.ext), id) } }))}
        ejercicio={() => ejercicio(formatoDe(book, selected), settings.lang, Math.random(), current?.escena)}
        onEstado={(id, e) => cambiarIdeas((x) => cambiarEstado(x, id, e))}
        onVincular={(a, b) => cambiarIdeas((x) => vincular(x, a, b))}
        onConvertir={convertirIdea} />}
      {!settings.tour && !hidden && <Recorrido sencillo={settings.sencillo} onTab={(id) => tabs.some((x) => x.id === id) && setTab(id)} />}
      <Paleta acciones={() => [
        ...[...perfilesPara(formatoDe(book, scope.id)).map((p) => ({ id: p.id, nombre: settings.lang === "en" ? p.en : p.es, salida: p.salida, preajuste: p.preajuste })), ...leerPerfiles(project.ext).map((p) => ({ id: p.id, nombre: p.nombre, salida: p.salida, preajuste: p.preajuste }))]
          .map((p) => ({ grupo: t("pub.perfil"), nombre: p.nombre, run: () => void exportar(p.salida, p.preajuste ? preajusteDe(project.ext?.maqueta?.[scope.id], p.preajuste) : project.ext?.maqueta?.[scope.id]) })),
        { grupo: t("pub.perfil"), nombre: t("pub.guardar"), run: async () => {
          const nombre = await ask(t("pub.nombre"));
          if (!nombre) return;
          const i = await choose(t("pub.salida"), ["PDF", "Word", "EPUB"]);
          if (i === null) return;
          const actual = project.ext?.maqueta?.[scope.id]?.preajuste as string | undefined;
          setProject((p) => ({ ...p, ext: { ...p.ext, perfiles: guardarPerfil(leerPerfiles(p.ext), nombre, (["pdf", "docx", "epub"] as const)[i], actual) } }));
          flash(t("pub.guardado", { n: nombre }));
        } },
        ...leerPerfiles(project.ext).map((p) => ({ grupo: t("pub.perfil"), nombre: t("pub.quitar", { n: p.nombre }), run: () => setProject((q) => ({ ...q, ext: { ...q.ext, perfiles: quitarPerfil(leerPerfiles(q.ext), p.id) } })) })),
        ...tabs.map((x) => ({ grupo: t("pal.ir"), nombre: x.label, run: () => setTab(x.id) })),
        { grupo: t("pal.ir"), nombre: t("settings.open"), run: () => setTab("settings") },
        { grupo: t("g.file"), nombre: t("file.new"), run: onNew }, { grupo: t("g.file"), nombre: t("file.open"), run: openFile },
        { grupo: t("g.file"), nombre: t("file.save"), run: saveNow }, { grupo: t("g.file"), nombre: t("file.saveas"), run: saveAs },
        ...(["pdf", "docx", "epub", "md", "html"] as const).map((k) => ({ grupo: t("file.exportH"), nombre: t(`export.${k}`), run: () => void exportar(k) })),
        { grupo: t("g.insert"), nombre: t("idea.titulo"), run: () => setIdeasAbiertas(true) },
        { grupo: t("esp.titulo"), nombre: sesion ? t("ses.terminar") : t("ses.iniciar"), run: () => void (sesion ? terminarSesion() : iniciarSesion()) },
        ...ESPACIOS.map((e) => ({ grupo: t("esp.titulo"), nombre: t(`esp.${e}` as "esp.focus"), run: () => irAEspacio(e) })),
        { grupo: t("g.view"), nombre: t("view.focus"), run: () => { setTab("book"); setFocus(true); } },
        { grupo: t("g.view"), nombre: settings.sencillo ? t("simple.full") : t("simple.on"), run: () => saveSettings({ sencillo: !settings.sencillo }) },
        { grupo: t("g.view"), nombre: settings.quiet ? t("view.check") : t("view.quiet"), run: () => saveSettings({ quiet: !settings.quiet }) },
        { grupo: t("g.insert"), nombre: t("ins.structure"), run: addTemplate },
        ...tools.flatMap((x) => [
          ...(x.Panel ? [{ grupo: t("bar.tools"), nombre: toolName(x), run: () => setTab(x.id) }] : []),
          ...(x.actions ?? []).map((ac) => ({ grupo: toolName(x), nombre: tr("a." + ac.label, ac.label), run: () => void ac.run(host) })),
        ]),
        ...scenes(book).map((s) => ({ grupo: t("pal.cap"), nombre: s.path ? `${s.path} › ${s.scene.title}` : s.scene.title, run: () => openScene(s.scene.id) })),
        ...cards.map((c) => ({ grupo: t("tab.cards"), nombre: c.name, run: () => host.openCard(c.id) })),
      ]} />
      <Ribbon
        tabs={tabs} tab={tab} onTab={(id) => { setTab(id); if (id === "map") setCardId(null); }}
        book={book} scope={scope} current={current} ambito={ambito} onAmbito={() => setAmbito(ambito === "libro" ? "todo" : "libro")}
        vista={vista} onVista={setVista}
        goal={goal} onGoal={(n) => setProject((p) => ({ ...p, goal: n }))} onConvert={convertir}
        onNew={onNew} onOpen={openFile} onSave={saveNow} onSaveAs={saveAs} onClose={cerrar} onImport={(k) => void importDoc(k, host)} onExport={(k: ExportKind) => void exportar(k)}
        onStructure={addTemplate} onSceneTpl={sceneTpls.length > 0 ? addSceneTemplate : undefined}
        onAddCard={() => host.addCard({ id: crypto.randomUUID(), type: "character", name: t("card.new"), notes: "" })}
        onScene={(patch) => current && setBook((b) => update(b, current.id, (n) => ({ ...n, ...patch })))}
        tools={tools} host={host}
        focus={focus} onFocus={() => setFocus(!focus)} onSettings={() => setTab("settings")}
        quiet={settings.quiet} onQuiet={() => saveSettings({ quiet: !settings.quiet })}
        sencillo={settings.sencillo} onSencillo={() => saveSettings({ sencillo: !settings.sencillo })}
      />
      <div className="body">
      <aside className="sidebar">
        {tab !== "cards" && tab !== "map" ? (
          <Tree
            book={book}
            selected={selected}
            onSelect={setSelected}
            onAdd={(id, kind) => {
              const [b, child] = addChild(book, id, kind);
              setBook(() => b);
              if (child) setSelected(child.id);
            }}
            onRemove={(id) => {
              // Borrar la raíz la deja en blanco (vacía y sin tipo); el resto se quita del árbol.
              const b: Node = id === book.id ? { id: book.id, kind: "blank", title: book.title, children: [] } : remove(book, id);
              setProject((p) => ({ ...snapshot(p, t("snap.beforeDelete"), true), book: b }));
              if (!find(b, selected)) setSelected(book.id);
            }}
            onRename={(id, title) => setBook((b) => update(b, id, (n) => ({ ...n, title })))}
            onMove={(id, target) => setBook((b) => move(b, id, target))}
            onShift={(id, dir) => setBook((b) => shift(b, id, dir))}
          />
        ) : (
          <div className="tree">
            <button onClick={() => {
              const c: Card = { id: crypto.randomUUID(), type: "character", name: t("card.new"), notes: "" };
              setCards((cs) => [...cs, c]);
              setCardId(c.id);
            }}>{t("ins.card")}</button>
            {CARD_TYPES.map((type) => {
              const group = cards.filter((c) => c.type === type);
              return group.length > 0 && (
                <section key={type}>
                  <h3>{t(`types.${type}`)}</h3>
                  <ul>
                    {group.map((c) => (
                      <li key={c.id}>
                        <div className={`item ${c.id === cardId ? "active" : ""}`} onClick={() => setCardId(c.id)}>
                          <span className="label">{c.name}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
        {goal > 0 && <footer><progress value={Math.min(words, goal)} max={goal} /></footer>}
      </aside>

      <main className="main">
        <header className="toolbar">
          {ToolPanel ? <span className="title">{toolName(tools.find((x) => x.id === tab)!)}</span>
            : tab === "layout" ? <span className="title">{t("tab.layout")}: {scope.title}</span>
            : tab === "cards" || tab === "map" || !current ? <span className="title">{card?.name ?? (tab === "map" ? t("map.title") : "")}</span>
            : <input className="title" aria-label={t("title.rename")} title={t("title.rename")} value={current.title} onChange={(e) => setBook((b) => update(b, current.id, (n) => ({ ...n, title: e.target.value })))} />}
        </header>

        {ToolPanel ? (
          <ToolPanel host={host} />
        ) : tab === "guide" ? (
          <Guia project={project} obra={libro ?? book} onIr={(id) => {
            if (id === "datos") { setSelected((libro ?? book).id); setTab("book"); }
            else setTab(tabs.some((x) => x.id === id) ? id : "plugins");
          }} />
        ) : tab === "plugins" ? (
          <PluginsPanel state={plug} onChange={setPlug} onMsg={flash} tools={TOOLS} catalog={catalog} />
        ) : tab === "settings" ? (
          <SettingsPanel update={info} onUpdate={onUpdate} />
        ) : tab === "historia" ? (
          <HistoriaPanel terminos={leerTerminos(project.ext)} onTerminos={(f) => setProject((p) => ({ ...p, ext: { ...p.ext, estilo: f(leerTerminos(p.ext)) } }))} book={book} cards={cards} datos={leerHistoria(project.ext)} onEscena={openScene} onFicha={(id) => { setCardId(id); setTab("cards"); }}
            onChange={(h: DatosHistoria) => setProject((p) => ({ ...p, ext: { ...p.ext, historia: h } }))} />
        ) : tab === "timeline" ? (
          <Timeline book={scope} eventos={leerHistoria(project.ext).eventos} onSelect={openScene} onDate={(id, date) => setBook((b) => update(b, id, (n) => ({ ...n, date })))} />
        ) : tab === "layout" ? (
          <Suspense fallback={<p className="empty">{t("w.loading")}</p>}><MaquetaPanel obra={scope} lang={bookLang} guardado={project.ext?.maqueta?.[scope.id]}
            onChange={(a) => setProject((p) => ({ ...p, ext: { ...p.ext, maqueta: { ...p.ext?.maqueta, [scope.id]: a } } }))}
            onPdf={() => void exportar("pdf")} onMeta={() => { setSelected(scope.id); setTab("book"); }} /></Suspense>
        ) : tab === "cork" ? (
          <Corkboard book={scope} onSelect={openScene} onSummary={(id, summary) => setBook((b) => update(b, id, (n) => ({ ...n, summary })))} />
        ) : tab === "style" ? (
          <Analysis book={scope} current={current} cards={cards} project={project} lang={bookLang}
            onDailyGoal={(n) => setProject((p) => ({ ...p, dailyGoal: n }))} onGoal={(n) => setProject((p) => ({ ...p, goal: n }))}
            onMetas={(m) => setProject((p) => ({ ...p, ext: { ...p.ext, metas: m } }))} />
        ) : tab === "review" ? (
          <RevisionPanel project={project} obra={scope} setProject={setProject} onOpen={openScene} onTexto={() => setRev((v) => v + 1)}>
            <EditorialPanel key={scope.id} obra={scope} actual={current && find(scope, current.id)} lang={bookLang} cfg={leerEditorial(project.ext)} onOpen={openScene}
              onCfg={(f) => setProject((p) => ({ ...p, ext: { ...p.ext, editorial: f(leerEditorial(p.ext)) } }))} />
          </RevisionPanel>
        ) : tab === "versions" ? (
          <Versions
            project={project}
            onSave={(label) => setProject((p) => snapshot(p, label))}
            onRestore={(id) => { setProject((p) => restore(p, id)); setSelected(book.id); setRev((r) => r + 1); }}
            onDelete={(id) => setProject((p) => ({ ...p, versions: p.versions.filter((v) => v.id !== id) }))}
          />
        ) : tab === "map" && !card ? (
          <RelationMap cards={cards} onSelect={setCardId} onMove={(id, x, y) => patchCard(id, { x, y })}
            onReorder={async () => { if (await confirmAsk(t("d.reorderMap"))) setCards((cs) => cs.map(({ x, y, ...c }) => c)); }} />
        ) : tab === "cards" || tab === "map" ? (
          card ? (
            <CardForm
              key={card.id}
              card={card}
              cards={cards}
              book={book}
              onPatch={(p) => patchCard(card.id, p)}
              onLink={(to, label) => setCards((cs) => enlazar(cs, card.id, to, label))}
              onUnlink={(i) => setCards((cs) => desenlazar(cs, card.id, i))}
              onOpenScene={openScene}
              onBack={tab === "map" ? () => setCardId(null) : undefined}
              onDelete={async () => {
                if (await confirmAsk(t("d.deleteCard", { name: card.name }))) {
                  // copia previa y sin relaciones colgantes hacia la ficha borrada
                  setProject((p) => ({ ...snapshot(p, t("snap.beforeDeleteCard"), true), cards: p.cards.filter((c) => c.id !== card.id).map((c) => (c.links?.some((l) => l.to === card.id) ? { ...c, links: c.links.filter((l) => l.to !== card.id) } : c)) }));
                  setCardId(null);
                }
              }}
            />
          ) : <p className="empty">{t("card.empty")}</p>
        ) : editable ? (
          <>
            {menc.length > 0 && (
              <div className="mentions">
                <span className="muted">{t("scene.in")}</span>
                {sceneCards.map((c) => <button key={c.id} className="chip" onClick={() => { setCardId(c.id); setTab("cards"); }}>{c.name}</button>)}
                {pendientes.map((m) => <button key={m.card.id} className="chip" title={t("men.confirmar")} onClick={() => setPanel(true)}>{m.card.name} ?</button>)}
              </div>
            )}
            {vista === "normal" && <MetaEscena escena={current!} cards={cards} onChange={(patch) => setBook((b) => update(b, current!.id, (n) => ({ ...n, escena: cambiar(n.escena, patch) })))} />}
            {vista === "continua" ? <Continua capitulos={scenes(libro ?? book).map((s) => s.scene)} inicial={current!.id} editor={(n) => editorDe(n)} onAbrir={(id) => { setSelected(id); setVista("normal"); }} />
              : vista === "partida" ? <Partida principal={editorDe(current!)} actual={current!.id} capitulos={scenes(libro ?? book).map((s) => s.scene)} editor={(n) => editorDe(n)} />
              : editorDe(current!)}
          </>
        ) : current && (esObra(current.kind) || esContenedor(current.kind)) ? (
          <BookMeta key={current.id} node={current} onChange={(meta) => setBook((b) => update(b, current.id, (n) => ({ ...n, meta })))} />
        ) : (
          <p className="empty" style={{ whiteSpace: "pre-line" }}>{t("empty.scene")}</p>
        )}
        {conflicto && (
          <div className="conflicto" role="alert">
            <span>{t("w.conflict")}</span>
            <button onClick={() => resolver("disco")}>{t("conflict.disk")}</button>
            <button onClick={() => resolver("mio")}>{t("conflict.mine")}</button>
            <button onClick={saveAs}>{t("file.saveas")}</button>
          </div>
        )}
        <div className="statusbar">
          <span className="espacios" role="group" aria-label={t("esp.titulo")}>
            {ESPACIOS.map((e) => <button key={e} aria-pressed={espacio === e} title={t(`esp.${e}.d` as "esp.focus.d")} onClick={() => irAEspacio(e)}>{t(`esp.${e}` as "esp.focus")}</button>)}
          </span>
          <span className="espacios" role="group" aria-label={t("pan.titulo")}>
            <button aria-pressed={settings.arbol} onClick={() => saveSettings({ arbol: !settings.arbol })}>{t("pan.arbol")}</button>
            <button aria-pressed={panel} onClick={() => setPanel(!panel)}>{t("ctx.titulo")}</button>
          </span>
          {warn ? <span role={warn.startsWith("⚠") ? "alert" : "status"} className={warn.startsWith("⚠") ? "warn" : "ok"}>{warn}</span> : fileName ? <span>{`${fileName} · ${status || t("st.open")}`}</span>
            : <span className="unsaved">{status || t("st.unsaved")}{!pending && <button onClick={saveAs} title="Ctrl+S">{t("st.saveHere")}</button>}</span>}
          {pending && <button onClick={reconnect}>{t("st.reconnect", { name: pending.name })}</button>}
          <span className="spacer" />
          {sesion
            ? <button className="sesion" title={t("ses.terminar")} onClick={terminarSesion}>⏱ {t(sesion.meta ? "ses.en.meta" : "ses.en", { m: minutosDe(sesion, new Date()), n: palabrasDe(sesion, words), g: sesion.meta ?? 0 })} · {t("ses.terminar")}</button>
            : <button className="sesion" onClick={() => void iniciarSesion()}>{t("ses.iniciar")}</button>}
          <select className="langsel" aria-label={t("book.lang")} title={t("book.lang")} value={bookLang} onChange={(e) => setProject((p) => ({ ...p, lang: e.target.value }))}>
            {langs.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
          {tab === "book" && editable && <span>{t("st.words.scene", { n: countWords(current!.content) + (current!.goal ? ` / ${current!.goal}` : "") })}</span>}
          {enRacha > 0 && <button className="racha-chip" title={t("streak.title")} onClick={() => setTab("style")}>🔥 {enRacha}</button>}
          <span>{t("st.today", { n: dayWords + (project.dailyGoal > 0 ? ` / ${project.dailyGoal}` : "") })}</span>
          <span>{t("st.words", { n: words })}{goal > 0 && t("st.pct", { n: Math.round((words / goal) * 100) })}</span>
        </div>
      </main>
      {panel && tab === "book" && editable && !focus && <Contexto escena={current!} fichas={sceneCards} pendientes={pendientes} onDecidir={decidirMencion} onAbrir={(id) => { setCardId(id); setTab("cards"); }} />}
      {buscar && <PanelBuscar key="buscar" k={buscar.k} reemplazo={buscar.reemplazo} book={book} actual={tab === "book" ? current?.id : undefined} editor={() => editorActivo.current}
        onOpen={(id, n) => { pendiente.current = n; openScene(id); }} onReplaceAll={replaceEverywhere} onClose={() => setBuscar(null)} />}
      {!settings.sencillo && <ToolBar tools={tools} name={toolName} tab={tab} onTab={setTab} host={host} />}
      </div>
    </div>
  );
}
