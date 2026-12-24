// The page of the open tab.
import { Suspense, lazy } from "react";
import { anclarLibro } from "./anclas";
import { BookMeta } from "./BookMeta";
import { migasDe } from "./Cabecera";
import { confirmAsk } from "./dialog";
import { EditorialPanel } from "./Editorial";
import { Cronologia } from "./PanelCronologia";
import { leerCrono } from "./cronologia";
import { CardForm } from "./PanelFichas";
import { cambiarEscena } from "./tramos";
import { leerTerminos } from "./estilo";
import { enEspanol } from "./comun/texto";
import { Guia } from "./Guia";
import { LimiteHerramienta, hostPara } from "./herramientas";
import { HistoriaPanel } from "./Historia";
import { t } from "./i18n";
import { RevisionPanel } from "./PanelRevision";
import { leerEditorial } from "./pasadas";
import { PluginsPanel } from "./PluginsPanel";
import { desenlazar, enlazar } from "./relations";
import { leerHistoria, type Historia as DatosHistoria } from "./relato";
import { MARCAS, MARCA_DE, poner, type Marca } from "./resaltar";
import type { Comentario } from "./revision";
import { SceneEditor } from "./SceneEditor";
import { SceneHead } from "./SceneHead";
import { saveSettings } from "./settings";
import { SettingsPanel } from "./SettingsPanel";
import { SPELL_LANGS } from "./spell";
import { ACEPTA, esContenedor, esObra, etiqueta, find, formatoDe, restaurarCapitulo, restaurarFichas, restore, scenes, update, type Node, type Project } from "./tree";
import { Empty, Loading } from "./ui/States";
import type { Taller } from "./useApp";
import { Analysis, Corkboard, RelationMap, Versions } from "./Views";
import { Continua, Partida } from "./VistasEscritura";

// La maquetación (composición, fuentes y PDF) se carga al abrir su pestaña.
const MaquetaPanel = lazy(() => import("./Maqueta").then((m) => ({ default: m.MaquetaPanel })));

// A version from before 3.0 has no anchors: the comments look for their quote again.
const conAnclas = (p: Project): Project => ({ ...p, book: anclarLibro(p.book, p.ext?.comentarios ?? []) });

export function Paginas(a: Taller) {
  const { project, proyecto, setProject, setBook, setCards, patchCard, estructura, book, cards, libro, scope, current, card, setCardId, tab, setTab, tabs, tools, toolsListas, plug, setPlug, alternar, formato, marcas, settings, espacio, flash, info, onUpdate, bookLang, spellLang, exportar, host, openScene, setSelected, abrirFicha, editorActivo, principal, alEditor, alMover, vista, setVista, setPanel, menc, cambiarNodo, anadirEn, editable, lectura, registroDe, alternarRegistro } = a;
  const abierta = tools.find((x) => x.id === tab && x.Panel);
  // The menu «Resaltar»: only the marks that something makes in this book, and for the workspace that is open.
  const disponibles = MARCAS.filter((m) => (m === "ortografia" ? SPELL_LANGS.includes(bookLang) : !MARCA_DE[m] || (tools.some((x) => x.id === MARCA_DE[m]) && (m === "fichas" || enEspanol({ bookLang })))));
  const onMarca = (m: Marca, on: boolean) => saveSettings({ resaltar: poner(settings.resaltar, [espacio ?? "draft"], [m], on) });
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
      host={nodo.id === current?.id ? host : { ...host, current: nodo }}
      lang={spellLang}
      formato={formatoDe(book, nodo.id)}
      comentarios={((project.ext?.comentarios ?? []) as Comentario[]).filter((c) => c.cap === nodo.id)}
      registro={registroDe(nodo.id)}
      onRegistrar={alternarRegistro}
      onComentario={(id, cita, texto) => { onMarca("comentarios", true); setProject((p) => ({ ...p, ext: { ...p.ext, comentarios: [...(p.ext?.comentarios ?? []), { id, cap: nodo.id, cita, texto, autor: book.meta?.author ?? "", fecha: new Date().toISOString() }] } })); }}
      compacto={vista !== "normal"}
      lectura={lectura}
    />
  );

  const encabezado = editable && <SceneHead node={current!} ext={project.ext} crumbs={migasDe(a)} cards={cards} mentions={menc} onPatch={cambiarNodo} onMeta={(patch, escena) => setBook((b) => update(b, current!.id, (n) => cambiarEscena(n, patch, escena)))}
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
          <HistoriaPanel crono={leerCrono(project.ext)} terminos={leerTerminos(project.ext)} onTerminos={(f) => setProject((p) => ({ ...p, ext: { ...p.ext, estilo: f(leerTerminos(p.ext)) } }))} book={book} cards={cards} datos={leerHistoria(project.ext)} onEscena={openScene} onFicha={(id) => { setCardId(id); setTab("cards"); }}
            onChange={(h: DatosHistoria) => setProject((p) => ({ ...p, ext: { ...p.ext, historia: h } }))} />
        ) : tab === "timeline" ? (
          <Cronologia project={project} book={scope} cards={cards} setProject={setProject} onEscena={openScene} onAviso={a.setStatus} />
        ) : tab === "layout" ? (
          <Suspense fallback={<Loading text={t("w.loading")} />}><MaquetaPanel obra={scope} lang={bookLang} guardado={project.ext?.maqueta?.[scope.id]}
            onChange={(a) => setProject((p) => ({ ...p, ext: { ...p.ext, maqueta: { ...p.ext?.maqueta, [scope.id]: a } } }))}
            onPdf={() => void exportar("pdf")} onMeta={() => { setSelected(scope.id); setTab("book"); }} /></Suspense>
        ) : tab === "cork" ? (
          <Corkboard book={scope} crono={leerCrono(project.ext)} onSelect={openScene} onSummary={(id, summary) => setBook((b) => update(b, id, (n) => ({ ...n, summary })))} />
        ) : tab === "style" ? (
          <Analysis book={scope} current={current} cards={cards} project={project} lang={bookLang}
            onDailyGoal={(n) => setProject((p) => ({ ...p, dailyGoal: n }))} onGoal={(n) => setProject((p) => ({ ...p, goal: n }))}
            onMetas={(m) => setProject((p) => ({ ...p, ext: { ...p.ext, metas: m } }))} />
        ) : tab === "review" ? (
          <RevisionPanel project={project} obra={scope} setProject={setProject} onOpen={openScene}>
            <EditorialPanel key={scope.id} obra={scope} actual={current && find(scope, current.id)} lang={bookLang} cfg={leerEditorial(project.ext)} onOpen={openScene}
              onCfg={(f) => setProject((p) => ({ ...p, ext: { ...p.ext, editorial: f(leerEditorial(p.ext)) } }))} />
          </RevisionPanel>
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
            onReorder={async () => { if (await confirmAsk(t("d.reorderMap"))) setCards((cs) => cs.map(({ x, y, ...c }) => c)); }} />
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
