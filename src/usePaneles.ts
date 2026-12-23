// What is open: the page, the chapter, the card, the view and the side panels. It also keeps the place of the cursor.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { irA, repintar } from "./Buscar";
import { anotar } from "./diagnostico";
import { irAEscena } from "./marcas";
import { sirve, toolName } from "./herramientas";
import { ESPACIOS, espacioDe, preset, type Espacio, type VistaEditor } from "./espacios";
import { t } from "./i18n";
import type { Herramienta } from "./pluginApi";
import { ajustar, claveDePosicion, posicionValida, type Posicion } from "./posicion";
import type { EditorVivo } from "./SceneEditor";
import { idbGet, idbSet } from "./store";
import { tramoDe, type Tramo } from "./tramos";
import { find, firstScene, formatoDe, type Project } from "./tree";
import type { Datos } from "./useProyecto";

type Tab = string; // pestaña fija o id de una herramienta con Panel
const TABS = ["guide", "book", "layout", "cork", "cards", "timeline", "map", "style", "search", "review", "versions", "historia"] as const; // pestañas fijas; su texto es t("tab.<id>")

export function usePaneles({ project, proyecto, setProject }: Datos, initial: Project, tools: Herramienta[], { lang, verTodas }: { lang: string; verTodas: boolean }) {
  const { book } = project;
  // Se vuelve a lo último que se abrió (no al primer capítulo): retomar donde se dejó.
  const [selected, setSel] = useState<string>(() => (initial.last && find(book, initial.last) ? initial.last : firstScene(book)?.id ?? book.id));
  const setSelected = (id: string) => { setSel(id); setProject((p) => (p.last === id ? p : { ...p, last: id })); };
  const [ambito, setAmbito] = useState<"libro" | "todo">("libro"); // en una saga/universo: vistas y exportación del libro actual o de todo
  const [cardId, setCardId] = useState<string | null>(null);
  const [tab, ponerTab] = useState<Tab>("book");
  const setTab = (id: Tab) => { proyecto.actual(); ponerTab(id); }; // the other page shows the last letter
  const editorActivo = useRef<Editor | null>(null);
  const [editorVisto, setEditorVisto] = useState<Editor | null>(null); // the same one, for the count of the status bar
  const principal = useRef<EditorVivo | null>(null);
  useEffect(() => () => { principal.current?.editor.destroy(); principal.current = null; }, []);
  const pendiente = useRef<number | Tramo | null>(null); // where to go when the chapter opens: the number of a result, or a scene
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
  const alEditor = (e: Editor | null) => {
    editorActivo.current = e;
    setEditorVisto(e);
    if (!e) return;
    const n = pendiente.current;
    pendiente.current = null;
    setTimeout(() => { if (e.isDestroyed) return; if (typeof n === "number") return irA(e, n); if (n === null || !irAEscena(e, n)) restaurarCursor(e); repintar(e); }, 30); // tras el autofoco del editor recién creado
  };
  const alMover = (id: string, sel: { from: number; to: number }) => { posicion.current.cursor[id] = sel; guardarPosicion(); };
  const [focus, setFocus] = useState(false);
  const [ideasAbiertas, setIdeasAbiertas] = useState(false);
  const [cajon, setCajon] = useState(false); // ventana pequeña: el árbol abierto sobre el texto
  const [panel, setPanel] = useState(false); // panel contextual (espacio Consulta)
  const [vista, setVista] = useState<VistaEditor>("normal");
  // The tools that serve this type of work (FMT-01). The others stay on, and the open page stays open.
  const formato = formatoDe(book, selected) ?? "novel";
  const visibles = useMemo(() => tools.filter((x) => verTodas || sirve(x.ficha, formato) || x.id === tab), [tools, verTodas, formato, tab]);
  const tabs = useMemo(() => [
    ...[...TABS, "plugins" as const].map((k) => ({ id: k as string, label: t(`tab.${k}`) })),
    ...visibles.filter((x) => x.Panel).map((x) => ({ id: x.id, label: toolName(x) })),
  ], [visibles, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tab !== "settings" && !tabs.some((x) => x.id === tab)) ponerTab("plugins"); }, [tabs, tab]); // the tool of the open page went off
  // `id`: a chapter or one of its scenes (ESC-01). A chapter opens where the cursor was, and a scene opens at its start.
  const openScene = (id: string) => {
    const b = proyecto.actual().book, x = find(b, id) ? undefined : tramoDe(b, id);
    if (x) return irATramo(x);
    setSelected(id); setTab("book");
  };
  const irATramo = (x: Tramo) => {
    const e = editorActivo.current;
    if (!e || tab !== "book" || x.capId !== selected) { pendiente.current = x; setSelected(x.capId); setTab("book"); return; }
    irAEscena(e, x);
    if (!document.activeElement?.matches(".tree .item:focus-visible")) e.view.focus(); // with the keyboard, the user stays in the tree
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
  return { selected, setSelected, ambito, setAmbito, cardId, setCardId, tab, setTab, tabs, visibles, formato, editorActivo, editorVisto, principal, pendiente, posicion, alEditor, alMover, focus, setFocus, ideasAbiertas, setIdeasAbiertas, cajon, setCajon, panel, setPanel, vista, setVista, espacio, irAEspacio, openScene, irATramo, abrirFicha, mostrarProyecto };
}
export type Paneles = ReturnType<typeof usePaneles>;
