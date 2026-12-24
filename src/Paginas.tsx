// The page of the open tab.
import { Suspense, lazy, useMemo } from "react";
import { absorberNotas, anclarLibro } from "./anclas";
import { BookMeta } from "./BookMeta";
import { migasDe } from "./Cabecera";
import { confirmAsk } from "./dialog";
import { EditorialPanel } from "./Editorial";
import { PAGINAS } from "./formas/paginas";
import { Cronologia } from "./PanelCronologia";
import { leerCrono } from "./cronologia";
import { CardForm } from "./PanelFichas";
import { Escaleta } from "./PanelEscaleta";
import { PaginaEstructura } from "./PanelEsqueleto";
import { escenaNueva } from "./esqueleto";
import { glosa, leerTerminos } from "./estilo";
import { marcarEntradas, propuestas } from "./indice";
import { Guia } from "./Guia";
import { LimiteHerramienta, hostPara } from "./herramientas";
import { HistoriaPanel } from "./Historia";
import { resolverCitas } from "./investigacion/citas";
import { t } from "./i18n";
import { RevisionPanel } from "./PanelRevision";
import { PluginsPanel } from "./PluginsPanel";
import { desenlazar, enlazar } from "./relations";
import { leerHistoria, type Historia as DatosHistoria } from "./relato";
import { conMedida } from "./metrica";
import { MARCAS, poner, type Marca } from "./resaltar";
import { MARCAS_LENGUA, hayMarca } from "./marcasLengua";
import type { Comentario } from "./revision";
import { SceneEditor } from "./SceneEditor";
import { SceneHead } from "./SceneHead";
import { saveSettings } from "./settings";
import { SettingsPanel } from "./SettingsPanel";
import { SPELL_LANGS } from "./spell";
import { ACEPTA, esContenedor, esObra, etiqueta, find, formatoDe, restaurarCapitulo, restaurarFichas, restore, scenes, update, type Node, type Project } from "./tree";
import { Empty, Loading } from "./ui/States";
import type { Taller } from "./useApp";
import { Analysis, RelationMap, Versions } from "./Views";
import { Continua, Partida } from "./VistasEscritura";

// La maquetación (composición, fuentes y PDF) se carga al abrir su pestaña.
const MaquetaPanel = lazy(() => import("./Maqueta").then((m) => ({ default: m.MaquetaPanel })));
const PaginasForma = lazy(() => import("./formas/PaginasForma").then((m) => ({ default: m.PaginasForma })));
const PaginaFuentes = lazy(() => import("./investigacion/PaginaFuentes").then((m) => ({ default: m.PaginaFuentes })));

// A version from before 3.0 has no anchors: the comments look for their quote again. Its margin notes become comments (UNI-04).
const conAnclas = (p: Project): Project => { const q = absorberNotas(p, new Date().toISOString()); return { ...q, book: anclarLibro(q.book, q.ext?.comentarios ?? []) }; };

export function Paginas(a: Taller) {
  const { project, proyecto, setProject, setBook, setCards, patchCard, estructura, book, cards, libro, scope, current, card, setCardId, tab, setTab, tabs, tools, toolsListas, plug, setPlug, alternar, formato, marcas, settings, espacio, flash, info, onUpdate, bookLang, spellLang, exportar, host, openScene, setSelected, abrirFicha, editorActivo, principal, alEditor, alMover, vista, setVista, setPanel, vistaEd, setVistaEd, pendiente, menc, cambiarNodo, anadirEn, editable, lectura, registroDe, alternarRegistro } = a;
  const abierta = tools.find((x) => x.id === tab && x.Panel);
  // The menu «Resaltar»: only the marks that something makes in this book, and for the workspace that is open.
  const disponibles = MARCAS.filter((m) => (m === "ortografia" ? SPELL_LANGS.includes(bookLang) : m === "fichas" ? tools.some((x) => x.id === "fichas-auto") : m === "metrica" ? formato === "poetry" && conMedida(bookLang) : !MARCAS_LENGUA.some((x) => x === m && !hayMarca(x, bookLang))));
  const onMarca = (m: Marca, on: boolean) => saveSettings({ resaltar: poner(settings.resaltar, [espacio ?? "draft"], [m], on) });
  // The layout shows the book as it goes out: the citations are text, and the bibliography is there.
  const maquetada = useMemo(() => (tab === "layout" ? resolverCitas(scope, project.ext, bookLang) : scope), [tab, scope, project.ext?.fuentes, project.ext?.citas, bookLang]); // eslint-disable-line react-hooks/exhaustive-deps
  const clave = [bookLang, ...tools.map((x) => x.id)].join(); // las extensiones se fijan al crear el editor: otro idioma o plugin = editor nuevo
  const editorDe = (nodo: Node, head?: React.ReactNode) => (
    <SceneEditor
      key={clave}
      clave={clave}
      id={nodo.id}
      proyecto={proyecto}
      principal={head !== undefined ? principal : undefined}
      head={head}
      onEditor={nodo.id === current?.id ? alEditor : undefined}
      alMover={nodo.id === current?.id ? alMover : undefined}
      tools={tools}
      marcas={marcas}
      disponibles={disponibles}
      onMarca={onMarca}
      onOperaciones={a.abrirOperaciones}
      host={nodo.id === current?.id ? host : { ...host, current: nodo }}
      lang={spellLang}
      formato={formatoDe(book, nodo.id)}
      comentarios={((project.ext?.comentarios ?? []) as Comentario[]).filter((c) => c.cap === nodo.id)}
      registro={registroDe(nodo.id)}
      onRegistrar={alternarRegistro}
      revisar={{ vistaRev: a.vistaRev, setVistaRev: (v) => { if (v !== "marcas") a.cerrarBuscar(); a.setVistaRev(v); }, decidirCambios: a.decidirCambios, irACambio: a.irACambio, abrirPagina: () => setTab("review") }}
      onComentario={(id, cita, texto) => { onMarca("comentarios", true); setProject((p) => ({ ...p, ext: { ...p.ext, comentarios: [...(p.ext?.comentarios ?? []), { id, cap: nodo.id, cita, texto, autor: book.meta?.author ?? "", fecha: new Date().toISOString() }] } })); }}
      onDividir={(antes, despues) => a.dividirEn(nodo.id, antes, despues)}
      onCitar={a.citar}
      compacto={vista !== "normal"}
      lectura={lectura}
    />
  );

  const encabezado = editable && <SceneHead node={current!} cursor={a.escenaVista} ext={project.ext} crumbs={migasDe(a)} cards={cards} mentions={menc}
    forma={{ obra: libro ?? book, formato, lang: bookLang, metrica: marcas.includes("metrica"), onNuevaFicha: (type, name) => { const c = { id: crypto.randomUUID(), type, name, notes: "" }; setCards((cs) => [...cs, c]); return c.id; } }}
    onPatch={cambiarNodo} onMeta={a.cambiarMeta}
    onCard={abrirFicha} onContext={() => setPanel(true)} onWrite={() => editorActivo.current?.commands.focus("start")} />;
  const Panel = abierta?.Panel;
  return Panel ? (
          <LimiteHerramienta x={abierta}><Panel host={hostPara(host, abierta.ficha)} /></LimiteHerramienta>
        ) : tab === "guide" ? (
          <Guia project={project} obra={libro ?? book} onIr={(id) => {
            if (id === "datos") { setSelected((libro ?? book).id); setTab("book"); }
            else setTab(tabs.some((x) => x.id === id) ? id : "plugins");
          }} />
        ) : tab === "plugins" ? (
          <PluginsPanel state={plug} onChange={setPlug} alternar={alternar} onMsg={flash} formato={formato} />
        ) : tab === "settings" ? (
          <SettingsPanel update={info} onUpdate={onUpdate} />
        ) : tab === "historia" ? (
          <HistoriaPanel project={project} lang={bookLang} crono={leerCrono(project.ext)} book={book} cards={cards} datos={leerHistoria(project.ext)} onEscena={openScene} onFicha={(id) => { setCardId(id); setTab("cards"); }}
            onChange={(h: DatosHistoria) => setProject((p) => ({ ...p, ext: { ...p.ext, historia: h } }))} />
        ) : tab === "timeline" ? (
          <Cronologia project={project} book={scope} cards={cards} setProject={setProject} onEscena={openScene} onAviso={a.setStatus} />
        ) : tab === "layout" ? (
          <Suspense fallback={<Loading text={t("w.loading")} />}><MaquetaPanel obra={maquetada} lang={bookLang} guardado={project.ext?.maqueta?.[scope.id]}
            onChange={(a) => setProject((p) => ({ ...p, ext: { ...p.ext, maqueta: { ...p.ext?.maqueta, [scope.id]: a } } }))}
            glosa={glosa(project.ext)} onProblema={a.irAProblema} proponer={() => propuestas(scope, cards, leerTerminos(project.ext))}
            onIndice={(ps) => estructura(t("des.indice"), (p) => ({ ...p, book: marcarEntradas(p.book, find(p.book, scope.id)!, ps) }))}
            onPdf={() => void exportar("pdf")} onMeta={() => { setSelected(scope.id); setTab("book"); }} /></Suspense>
        ) : tab === "fuentes" ? (
          <Suspense fallback={<Loading text={t("w.loading")} />}><PaginaFuentes project={project} lang={bookLang} capitulo={current} lectura={lectura} vista={a.vistaInv} onVista={a.setVistaInv} abierta={a.fuenteId} onAbierta={a.setFuenteId}
            setProject={setProject} onInsertar={a.notaAlTexto} onAbrir={(id, lugar) => { pendiente.current = lugar ?? null; openScene(id); }} onAviso={flash} /></Suspense>
        ) : PAGINAS.some((x) => x === tab) ? (
          <Suspense fallback={<Loading text={t("w.loading")} />}><PaginasForma pagina={tab as (typeof PAGINAS)[number]} project={project} obra={libro ?? book} formato={formato} current={current} cards={cards} lectura={lectura} setProject={setProject} onPaso={estructura}
            onAbrir={(id, lugar) => { pendiente.current = lugar ?? null; openScene(id); }} onFuente={a.verFuente} seleccion={() => {
              const s = principal.current?.editor.state, cita = s && !s.selection.empty ? s.doc.textBetween(s.selection.from, Math.min(s.selection.to, s.selection.$from.end())).trim().slice(0, 300) : "";
              return cita && current ? { cap: current.id, cita } : undefined;
            }} /></Suspense>
        ) : tab === "estructura" ? (
          <PaginaEstructura project={project} ambito={scope} setProject={setProject} onPaso={estructura} onAbrir={openScene} onIdeas={() => a.setIdeasAbiertas(true)} onAviso={flash} />
        ) : tab === "escaleta" ? (
          <Escaleta key={scope.id} project={project} book={scope} cards={cards} lang={bookLang} lectura={lectura} setProject={setProject} onPaso={estructura} onAbrir={openScene} onAviso={a.setStatus} onNueva={() => { let id: string | undefined; estructura(t("des.anadir", { t: t("his.escena") }), (p) => { const [q, n] = escenaNueva(p, scope.id); id = n?.id; return q; }); return id; }}
            onMover={(f, sobre, despues) => a.soltarFila(f.id, f.nombre, sobre.id, despues)} onPasar={(f, dir) => a.pasarFila(f.id, f.nombre, dir)} />
        ) : tab === "style" ? (
          <Analysis book={scope} current={current} cards={cards} project={project} lang={bookLang}
            onDailyGoal={(n) => setProject((p) => ({ ...p, dailyGoal: n }))} onGoal={(n) => setProject((p) => ({ ...p, goal: n }))}
            onMetas={(m) => setProject((p) => ({ ...p, ext: { ...p.ext, metas: m } }))} />
        ) : tab === "editorial" ? (
          <EditorialPanel key={scope.id} project={project} obra={scope} lang={bookLang} cards={cards} setProject={setProject} estructura={estructura} vista={vistaEd} onVista={setVistaEd} onAviso={flash}
            onOpen={(id, lugar) => { pendiente.current = lugar ?? null; openScene(id); }} />
        ) : tab === "review" ? (
          <RevisionPanel project={project} obra={scope} lang={bookLang} setProject={setProject} estructura={estructura} decidir={a.decidirCambios} comparar={a.comparar} onOpen={openScene} onAviso={flash} />
        ) : tab === "versions" ? (
          <Versions
            project={project}
            onRestore={(id) => { estructura(t("des.version"), (p) => conAnclas(restore(p, id))); setSelected(book.id); }}
            onCapitulo={(id, cap) => { estructura(t("des.version"), (p) => conAnclas(restaurarCapitulo(p, id, cap))); }}
            onFichas={(id) => setProject((p) => restaurarFichas(p, id))}
            onDelete={(id) => setProject((p) => ({ ...p, versions: p.versions.filter((v) => v.id !== id) }))}
          />
        ) : tab === "map" && !card ? (
          <RelationMap cards={cards} onSelect={setCardId} onMove={(id, x, y) => patchCard(id, { x, y })}
            onReorder={async () => { if (await confirmAsk(t("d.reorderMap"), t("map.reorder"))) setCards((cs) => cs.map(({ x, y, ...c }) => c)); }} />
        ) : tab === "cards" || tab === "map" ? (
          card ? (
            <CardForm
              key={card.id}
              card={card}
              project={project}
              setProject={setProject}
              onAviso={flash}
              onPatch={(p) => patchCard(card.id, p)}
              onLink={(to, label) => setCards((cs) => enlazar(cs, card.id, to, label))}
              onUnlink={(i) => setCards((cs) => desenlazar(cs, card.id, i))}
              onOpenScene={openScene}
            />
          ) : <Empty icon="pen" title={t(cards.length ? "card.elige" : "card.primera")} text={t("card.empty")} />
        ) : editable && !toolsListas ? ( // the editor is made with its tools: without this it would be made two times
          <Loading text={t("w.loading")} />
        ) : editable ? (
          vista === "continua" ? <Continua capitulos={scenes(libro ?? book).map((s) => s.scene)} inicial={current!.id} editor={(n) => editorDe(n)} onAbrir={(id) => { setSelected(id); setVista("normal"); }} />
            : vista === "partida" ? <Partida principal={editorDe(current!, encabezado)} actual={current!.id} capitulos={scenes(libro ?? book).map((s) => s.scene)} editor={(n) => editorDe(n)} />
            : editorDe(current!, encabezado)
        ) : current && (esObra(current.kind) || esContenedor(current.kind)) ? (
          <BookMeta key={current.id} node={current} onChange={(meta) => setBook((b) => update(b, current.id, (n) => ({ ...n, meta })))} />
        ) : (
          <Empty icon="pen" title={t("empty.scene.t")} text={t("empty.scene")}>{current && ACEPTA[current.kind][0] && <button className="on" onClick={() => anadirEn(current.id, ACEPTA[current.kind][0])}>{t("tree.add", { k: etiqueta(ACEPTA[current.kind][0], formatoDe(book, current.id), false) })}</button>}</Empty>
        );
}
