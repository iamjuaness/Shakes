// The state of an open project: it puts the hooks together and adds the actions that need more than one of them.
import { useEffect, useMemo } from "react";
import { leerIdeas, marcarConvertida, tituloDe } from "./bandeja";
import { anotar } from "./diagnostico";
import { ask, avisar, choose, confirmAsk } from "./dialog";
import { exportAs, type ExportKind } from "./exporting";
import { pickProject } from "./fileio";
import { Key, t } from "./i18n";
import { decidir, leerDecisiones, menciones as buscarMenciones } from "./menciones";
import type { AppHost } from "./pluginApi";
import { controlPrevio } from "./publicacion";
import { marcasDe } from "./resaltar";
import { saveSettings, useSettings } from "./settings";
import { SPELL_LANGS, langName } from "./spell";
import { CARD_TYPES, addChild, applyTemplate, bookOf, conTexto, esContenedor, find, firstScene, obraFinal, snapshot, totalWords, update, wrapIn, type Card, type Kind, type Node, type Project } from "./tree";
import type { Update } from "./update";
import { useAtajos } from "./useAtajos";
import { useBusqueda } from "./useBusqueda";
import { useAvisos, useGuardado, type Apertura } from "./useGuardado";
import { usePaneles } from "./usePaneles";
import { usePlugins } from "./usePlugins";
import { useProyecto } from "./useProyecto";
import { useRegistro } from "./useRegistro";
import { useSesion } from "./useSesion";

// `hidden`: la pantalla de inicio está encima (Nuevo…); App sigue montada para no perder el estado ni el autoguardado.
// `lectura`: otra pestaña escribe este proyecto; aquí nada lo cambia ni lo guarda. `dejar`: Root lo llama antes de abrir otro.
export interface AppProps extends Apertura { lectura?: boolean; hidden?: boolean; onNew: () => void; onOpen: (s: { project: Project; handle: any }) => Promise<void>; update: Update | null; onUpdate: (u: Update | null) => void }

export function useApp(props: AppProps) {
  const { initial, lectura = false, hidden = false, onNew, onOpen, update: info, onUpdate } = props;
  const settings = useSettings();
  const avisos = useAvisos(), { setStatus, setWarn, flash } = avisos;
  const datos = useProyecto(initial, lectura), { project, proyecto, setProject, setBook, setCards, patchCard, estructura, enArbol, moverPaso } = datos, { book, cards } = project;
  const extras = usePlugins(book, setWarn, flash), { tools, structures, sceneTpls } = extras;
  const paneles = usePaneles(datos, initial, tools, settings), { selected, setSelected, ambito, setAmbito, cardId, setCardId, tab, setTab, editorActivo, setFocus, setIdeasAbiertas, cajon, setCajon, panel, vista, openScene, abrirFicha } = paneles;
  const guardado = useGuardado(props, datos, paneles, avisos, lectura, hidden), { saveNow, saveAs } = guardado;
  const sesiones = useSesion(datos, flash, settings.descanso);
  const busqueda = useBusqueda(datos, paneles, setStatus), { abrirBuscar } = busqueda;
  const registro = useRegistro(datos, flash);
  // The migration to the format 3 could not put some dates in order (CRO-01). The user reads it one time.
  const sinOrden: string[] | undefined = project.ext?.migracion?.fechas;
  useEffect(() => {
    if (!sinOrden?.length || lectura) return;
    setProject((p) => { const { migracion: _, ...ext } = p.ext ?? {}; return { ...p, ext }; });
    void avisar(t("mig.aviso", { l: "\n• " + sinOrden.slice(0, 20).join("\n• ") + (sinOrden.length > 20 ? "\n…" : "") }));
  }, [sinOrden]); // eslint-disable-line react-hooks/exhaustive-deps

  async function openFile() {
    try {
      const r = await pickProject();
      if (r) await onOpen(r);
    } catch (e) { anotar("abrir", e); setWarn(t("w.invalid")); }
  }

  function deshacer(rehacer: boolean) {
    const r = moverPaso(rehacer);
    if (!r) return;
    if (!r.book) return flash(t("des.no", { n: r.nombre }));
    if (!find(r.book, selected)) setSelected(firstScene(r.book)?.id ?? r.book.id);
    setStatus(t(rehacer ? "des.rehecho" : "des.hecho", { n: r.nombre }));
  }
  useAtajos({ hidden, deshacer, escape: () => setFocus(false), teclas: { s: saveNow, S: saveAs, n: onNew, o: openFile, f: () => abrirBuscar(false), h: () => abrirBuscar(true), ",": () => setTab("settings"), I: () => setIdeasAbiertas(true) } });

  const current = find(book, selected);
  const libro = bookOf(book, selected);
  const cambiarIdeas = (f: (x: ReturnType<typeof leerIdeas>) => ReturnType<typeof leerIdeas>) => setProject((p) => ({ ...p, ext: { ...p.ext, ideas: f(leerIdeas(p.ext)) } }));
  // Una idea pasa a ser un capítulo nuevo o una ficha sin copiar el texto a mano; la idea queda marcada como lista.
  const convertirIdea = async (id: string, tipo: "escena" | "ficha") => {
    const idea = leerIdeas(project.ext).find((i) => i.id === id);
    if (!idea) return;
    const titulo = tituloDe(idea.texto);
    if (tipo === "escena") {
      const p = proyecto.actual(), [b, hijo] = addChild(p.book, (bookOf(p.book, selected) ?? p.book).id);
      if (!hijo) return setStatus(t("idea.sinEscena"));
      const html = "<p>" + idea.texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n+/g, "</p><p>") + "</p>";
      setProject({ ...p, book: update(b, hijo.id, (n) => ({ ...n, title: titulo, content: html })), ext: { ...p.ext, ideas: marcarConvertida(leerIdeas(p.ext), id, "escena", hijo.id) } });
      setSelected(hijo.id); setTab("book");
    } else {
      const i = await choose(t("idea.tipoFicha"), CARD_TYPES.map((k) => t(`types.${k}` as "types.character")));
      if (i === null) return;
      const c: Card = { id: crypto.randomUUID(), type: CARD_TYPES[i], name: titulo, notes: idea.texto };
      setProject((p) => ({ ...p, cards: [...p.cards, c], ext: { ...p.ext, ideas: marcarConvertida(leerIdeas(p.ext), id, "ficha", c.id) } }));
      setCardId(c.id); setTab("cards");
    }
  };
  const alcance = (b: Node) => (esContenedor(b.kind) && ambito === "libro" ? bookOf(b, selected) ?? b : b);
  const scope = alcance(book); // raíz sobre la que trabajan corcho, línea, estilo y exportación
  const card = cards.find((c) => c.id === cardId);
  const words = totalWords(book);
  const bookLang = project.lang || settings.lang; // proyectos antiguos sin idioma: el de la interfaz
  const marcas = marcasDe(settings.resaltar, paneles.espacio);
  const spellLang = marcas.includes("ortografia") && SPELL_LANGS.includes(bookLang) ? bookLang : null;
  const langs = useMemo(() => [...new Set([...SPELL_LANGS, bookLang])].map((c) => [c, langName(c)]).sort((a, b) => a[1].localeCompare(b[1])), [bookLang, settings.lang]);
  // Antes de exportar se muestran los problemas del control previo; un error de exportación no toca el proyecto.
  const exportar = async (k: ExportKind, maqueta: Record<string, unknown> | undefined = project.ext?.maqueta?.[scope.id]) => {
    const obra = alcance(proyecto.actual().book);
    if (k !== "tex") {
      const ps = controlPrevio(obraFinal(obra), k, settings.lang === "en");
      if (ps.length && !(await confirmAsk(t("pub.previo", { n: ps.length, l: ps.map((x) => "• " + x.mensaje).join("\n") })))) return;
    }
    return exportAs(k, obra, bookLang, maqueta).then((n) => { if (n) setStatus(t("st.exported", { n })); }, (e) => { anotar("exportar", e); console.error(e); flash(t("w.export") + ": " + String(e?.message ?? e)); });
  };
  const hostDe = (p: Project): AppHost => ({ project: p, scope: alcance(p.book), setProject, openScene, notify: setStatus, t: (k, v) => t(k as Key, v), lang: settings.lang, bookLang, current: find(p.book, selected), cards: p.cards, addCard: (c) => setCards((cs) => [...cs, c]), patchCard, openCard: (id) => { setCardId(id); setTab("cards"); } });
  const host = hostDe(project), hostVivo = () => hostDe(proyecto.actual()); // for the screen, and for an action of the user

  // El proyecto actual pasa a ser el primer libro de una saga (o la saga, una parte de un universo). Antes se guarda una copia.
  async function convertir() {
    const kind = book.kind === "book" ? "saga" : "universe";
    const name = await ask(kind === "saga" ? t("d.sagaName") : t("d.universeName"), kind === "saga" ? t("d.sagaDef", { t: book.title }) : t("d.universeDef", { t: book.title }));
    if (!name?.trim()) return;
    estructura(t(kind === "saga" ? "des.saga" : "des.universo"), (p) => ({ ...snapshot(p, kind === "saga" ? t("snap.beforeSaga") : t("snap.beforeUniverse"), true), book: wrapIn(p.book, kind, name.trim()) }));
    setAmbito("libro");
  }

  async function addTemplate() {
    const i = await choose(t("d.addStructure"), structures.map((x) => x.name));
    if (i !== null) enArbol(t("ins.structure"), (b) => applyTemplate(b, structures[i]));
  }

  async function addSceneTemplate() {
    if (!current || !conTexto(current.kind)) return;
    const i = await choose(t("d.insertTpl"), sceneTpls.map((x) => (x.genre ? `${x.name} · ${x.genre}` : x.name)));
    if (i === null) return;
    setBook((b) => update(b, current.id, (n) => ({ ...n, content: (n.content ?? "") + sceneTpls[i].html })));
    editorActivo.current?.commands.focus("end");
  }

  const editable = !!current && conTexto(current.kind);
  // Only when something shows them: the row «Aparecen aquí» of the chapter head, or the context panel.
  const menc = editable && tab === "book" && (vista !== "continua" || panel) ? buscarMenciones(current!, cards, leerDecisiones(project.ext)) : [];
  const sceneCards = menc.filter((m) => !m.ambigua).map((m) => m.card);
  const pendientes = menc.filter((m) => m.ambigua);
  const nuevaFicha = () => { const c: Card = { id: crypto.randomUUID(), type: "character", name: t("card.new"), notes: "" }; setCards((cs) => [...cs, c]); abrirFicha(c.id); };
  const anadirEn = (id: string, kind?: Kind) => {
    const [b, child] = addChild(proyecto.actual().book, id, kind);
    if (!child) return;
    enArbol(t("des.anadir", { t: child.title }), () => b);
    setSelected(child.id);
  };
  // El estado sale en el árbol y se deshace con Ctrl+Z allí; lo demás es del capítulo abierto.
  const cambiarNodo = (patch: Partial<Node>) => {
    if (!current) return;
    const f = (b: Node) => update(b, current.id, (n) => ({ ...n, ...patch }));
    if ("status" in patch) enArbol(t("des.estado", { t: current.title }), f); else setBook(f);
  };
  const pequena = matchMedia("(max-width: 760px)").matches; // the tree is a drawer (the same width as in shell.css)
  const alternarArbol = () => { if (pequena) setCajon(!cajon); else saveSettings({ arbol: !settings.arbol }); };
  const decidirMencion = (fichaId: string, v: "si" | "no") => setProject((p) => ({ ...p, ext: { ...p.ext, menciones: decidir(leerDecisiones(p.ext), current!.id, fichaId, v) } }));

  return {
    info, onUpdate, onNew, lectura, hidden, settings, ...avisos, ...datos, ...extras, ...paneles, ...guardado, ...busqueda, ...sesiones, ...registro,
    book, cards, openFile, current, libro, cambiarIdeas, convertirIdea, scope, card, words, bookLang, marcas, spellLang, langs, exportar, host, hostVivo,
    convertir, addTemplate, addSceneTemplate, editable, menc, sceneCards, pendientes, nuevaFicha, anadirEn, cambiarNodo, pequena, alternarArbol, decidirMencion,
  };
}
export type Taller = ReturnType<typeof useApp>;
