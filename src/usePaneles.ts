// What is open: the page, the chapter, the card, the view and the side panels. It also keeps the place of the cursor.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { irA, repintar, type Lugar } from "./Buscar";
import { anotar } from "./diagnostico";
import { escenaEn, irAEscena } from "./marcas";
import { sirve, toolName } from "./herramientas";
import type { VistaEd } from "./Editorial";
import { ESPACIOS, espacioDe, preset, type Espacio, type VistaEditor } from "./espacios";
import { t } from "./i18n";
import type { Herramienta } from "./pluginApi";
import { ajustar, claveDePosicion, posicionValida, type Posicion } from "./posicion";
import type { EditorVivo } from "./SceneEditor";
import { idbGet, idbSet } from "./store";
import { tramoDe, type Tramo } from "./tramos";
import { find, firstScene, formatoDe, type Project } from "./tree";
import { paginaDe, PAGINAS } from "./formas/paginas";
import { conInvestigacion } from "./investigacion/fuentes";
import type { Datos } from "./useProyecto";

// How the text shows the recorded changes: with their marks, all accepted or all rejected (REV-02). The last two are only to read.
export const VISTAS_REV = ["marcas", "final", "original"] as const;
export type VistaRev = (typeof VISTAS_REV)[number];
type Tab = string; // pestaña fija o id de una herramienta con Panel
const TABS = ["guide", "book", "layout", "estructura", "escaleta", "cards", "timeline", "map", "style", "editorial", "search", "review", "versions", "historia", "fuentes", ...PAGINAS] as const; // pestañas fijas; su texto es t("tab.<id>")

export function usePaneles({ project, proyecto, setProject }: Datos, initial: Project, tools: Herramienta[], { lang, verTodas }: { lang: string; verTodas: boolean }) {
  const { book } = project;
  // Se vuelve a lo último que se abrió (no al primer capítulo): retomar donde se dejó.
  const [selected, setSel] = useState<string>(() => (initial.last && find(book, initial.last) ? initial.last : firstScene(book)?.id ?? book.id));
  const setSelected = (id: string) => { setSel(id); setProject((p) => (p.last === id ? p : { ...p, last: id })); };
  const [ambito, setAmbito] = useState<"libro" | "todo">("libro"); // en una saga/universo: vistas y exportación del libro actual o de todo
  const [cardId, setCardId] = useState<string | null>(null);
  const [vistaEd, setVistaEd] = useState<VistaEd>("informe"); // the view of the editorial review: it stays when you go to the text and come back
  const [tab, ponerTab] = useState<Tab>("book");
  const setTab = (id: Tab) => { proyecto.actual(); ponerTab(id); }; // the other page shows the last letter
  const editorActivo = useRef<Editor | null>(null);
  const [editorVisto, setEditorVisto] = useState<Editor | null>(null); // the same one, for the count of the status bar
  const principal = useRef<EditorVivo | null>(null);
  useEffect(() => () => { principal.current?.editor.destroy(); principal.current = null; }, []);
  const pendiente = useRef<Lugar | Tramo | ((e: Editor) => void) | null>(null); // where to go when the chapter opens: a result of the search, a scene, or what a function finds
  // Posición de trabajo (cursor por capítulo y espacio): vive en IndexedDB, fuera del proyecto, para no escribir el archivo al mover el cursor.
  const posicion = useRef<Posicion>({ cursor: {} });
  const posCargada = useRef(false);
  const selRef = useRef(selected);
  selRef.current = selected;
  const posTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const claveActual = () => { const id = proyecto.visto().file?.projectId; return id ? claveDePosicion(id) : null; };
  const escribirPosicion = () => {
    posTimer.current = undefined;
    const k = claveActual();
    if (k && posCargada.current) idbSet(k, posicion.current).catch((e) => anotar("posicion.guardar", e));
  };
  // On close it writes at once: a late write put back the place of a project that the user had just deleted.
  useEffect(() => () => { if (posTimer.current === undefined) return; clearTimeout(posTimer.current); escribirPosicion(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const guardarPosicion = () => {
    clearTimeout(posTimer.current);
    posTimer.current = setTimeout(escribirPosicion, 500);
  };
  const restaurarCursor = (e: Editor) => {
    const c = ajustar(posicion.current.cursor[selRef.current], e.state.doc.content.size);
    if (c) e.chain().setTextSelection(c).scrollIntoView().run();
  };
  // The scene where the cursor is (ESC-02). undefined: the first one of the chapter. When it changes, the project gets the text at once: a new cut
  // must be there before the page looks for its scene. It waits for the editor to finish its own change.
  const [escenaVista, setEscenaVista] = useState<string | undefined>(undefined), enEscena = useRef<string | undefined>(undefined);
  const verEscena = (id: string | undefined) => {
    if (enEscena.current === id) return;
    enEscena.current = id;
    setTimeout(() => { if (enEscena.current !== id) return; proyecto.actual(); setEscenaVista(id); }, 0);
  };
  const alEditor = (e: Editor | null) => {
    editorActivo.current = e;
    setEditorVisto(e);
    if (!e) return;
    verEscena(escenaEn(e.state.doc, e.state.selection.from));
    const n = pendiente.current;
    pendiente.current = null;
    setTimeout(() => { if (e.isDestroyed) return; if (typeof n === "function") return n(e); if (n && "bloque" in n) return irA(e, n); if (n === null || !irAEscena(e, n)) restaurarCursor(e); repintar(e); }, 30); // tras el autofoco del editor recién creado
  };
  const alMover = (id: string, sel: { from: number; to: number }, escena?: string) => { posicion.current.cursor[id] = sel; guardarPosicion(); verEscena(escena); };
  const [focus, setFocus] = useState(false);
  const [ideasAbiertas, setIdeasAbiertas] = useState(false);
  const [cajon, setCajon] = useState(false); // ventana pequeña: el árbol abierto sobre el texto
  const [panel, setPanel] = useState(false); // panel contextual (espacio Consulta)
  const [vista, setVista] = useState<VistaEditor>("normal");
  const [vistaRev, setVistaRev] = useState<VistaRev>("marcas");
  // The tools that serve this type of work (FMT-01). The others stay on, and the open page stays open.
  const formato = formatoDe(book, selected) ?? "novel";
  const visibles = useMemo(() => tools.filter((x) => verTodas || sirve(x.ficha, formato) || x.id === tab), [tools, verTodas, formato, tab]);
  const conFuentes = verTodas || tab === "fuentes" || conInvestigacion(formato, project.ext); // the research module (block 10)
  const tabs = useMemo(() => [
    ...[...TABS, "plugins" as const].filter((k) => (k === "fuentes" ? conFuentes : !PAGINAS.some((x) => x === k) || verTodas || tab === k || paginaDe(formato) === k)).map((k) => ({ id: k as string, label: t(`tab.${k}`) })),
    ...visibles.filter((x) => x.Panel).map((x) => ({ id: x.id, label: toolName(x) })),
  ], [visibles, lang, conFuentes, verTodas, formato, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab !== "settings" && !tabs.some((x) => x.id === tab)) ponerTab("plugins"); }, [tabs, tab]); // the tool of the open page went off
  // `id`: a chapter or one of its scenes (ESC-01). A chapter opens where the cursor was, and a scene opens at its start. A scene that went to
  // another chapter can have the id of the chapter that it left (ESC-03): the scene goes first.
  const openScene = (id: string) => {
    const b = proyecto.actual().book, x = tramoDe(b, id);
    if (x && x.capId !== id) return irATramo(x);
    if (pendiente.current) setVistaRev("marcas"); // to go to a place of the text, the text must be there
    setSelected(id); setTab("book");
  };
  const irATramo = (x: Tramo) => {
    const e = editorActivo.current, oculto = vistaRev !== "marcas";
    setVistaRev("marcas");
    if (!e || tab !== "book" || x.capId !== selected) { pendiente.current = x; setSelected(x.capId); setTab("book"); return; }
    const ir = () => {
      if (e.isDestroyed) return;
      irAEscena(e, x);
      if (!document.activeElement?.matches(".tree .item:focus-visible")) e.view.focus(); // with the keyboard, the user stays in the tree
    };
    if (oculto) setTimeout(ir, 30); else ir(); // the text comes back to the page before it scrolls
  };
  const abrirFicha = (id: string) => { setCardId(id); setTab("cards"); };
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
    }).catch((e) => { anotar("posicion.leer", e); posCargada.current = true; });
  }, [project.file?.projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!posCargada.current || !espacio || posicion.current.espacio === espacio) return;
    posicion.current.espacio = espacio;
    guardarPosicion();
  }, [espacio]); // eslint-disable-line react-hooks/exhaustive-deps
  // Another project, or another version of this one.
  function mostrarProyecto(p: Project) {
    setSel(p.last && find(p.book, p.last) ? p.last : firstScene(p.book)?.id ?? p.book.id);
    setCardId(null);
  }
  return { selected, setSelected, ambito, setAmbito, cardId, setCardId, tab, setTab, tabs, visibles, formato, editorActivo, editorVisto, principal, pendiente, posicion, alEditor, alMover, escenaVista, focus, setFocus, ideasAbiertas, setIdeasAbiertas, cajon, setCajon, panel, setPanel, vista, setVista, vistaRev, setVistaRev, vistaEd, setVistaEd, espacio, irAEspacio, openScene, irATramo, abrirFicha, mostrarProyecto };
}
export type Paneles = ReturnType<typeof usePaneles>;
