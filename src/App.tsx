// The window of an open project. The state comes from `useApp`; this file only puts the pieces in their place.
import { cambiarEstado, anadirIdea, leerIdeas, quitarIdea, vincular } from "./bandeja";
import { acciones } from "./acciones";
import { PanelBuscar } from "./Buscar";
import { Cabecera } from "./Cabecera";
import { Contexto } from "./Contexto";
import { ejercicio } from "./ejercicios";
import { Recorrido } from "./Guia";
import { t } from "./i18n";
import { Ideas } from "./Ideas";
import { importDoc } from "./importing";
import { Lateral } from "./Lateral";
import { Limite } from "./Limite";
import { Paginas } from "./Paginas";
import { Paleta } from "./Paleta";
import { racha } from "./progreso";
import { descansoDe, minutosDe } from "./sesion";
import { LETRAS, saveSettings } from "./settings";
import { StatusBar } from "./StatusBar";
import { TopBar } from "./TopBar";
import { datosDe } from "./tramos";
import { VentanaCitar } from "./investigacion/VentanaCitar";
import { VentanaOperaciones } from "./VentanaOperaciones";
import { escritas, formatoDe, mismoArbol, today, writtenOn } from "./tree";
import { estable } from "./ui/estable";
import { useApp, type AppProps } from "./useApp";

// The pieces that a letter does not change: they are drawn again only when one of their data is different (REN-03).
const Barra = estable(TopBar), Estado = estable(StatusBar);
const Consulta = estable(Contexto, { capitulo: (a, b) => a.summary === b.summary && a.goal === b.goal && a.inicial === b.inicial && a.escenas === b.escenas && mismoArbol(a, b), ext: (a, b) => a?.fichas === b?.fichas && a?.cronologia === b?.cronologia && a?.fuentes === b?.fuentes && a?.notasInv === b?.notasInv });

export default function App(props: AppProps) {
  const a = useApp(props);
  const { project, proyecto, setProject, book, scope, libro, current, words, settings, tab, setTab, tabs, focus, setFocus, vista, setVista, panel, setPanel, cajon, setCajon, espacio, irAEspacio, irATab, openScene, abrirFicha, editable, editorActivo, sesion, iniciarSesion, terminarSesion, buscar, conflicto, resolver, saveAs, exportar, exportarTodo, lectura, hidden, hostVivo, cambiarIdeas } = a;
  const { goal } = project;

  return (
    <div className={`app ${settings.arbol ? "" : "sin-arbol"} ${focus && settings.tour ? "focus" : ""} ${cajon ? "cajon" : ""} ${a.marcas.includes("comentarios") ? "" : "sin-comentarios"} ${settings.foco ? "foco-parrafo" : ""} ${settings.sencillo ? "sencilla" : ""}`}
      style={{ "--sidebar-w": settings.anchoArbol + "px", "--editor-size": settings.fontSize + "px", "--editor-width": settings.width + "px", "--editor-lh": settings.interlineado, "--editor-ls": settings.espaciado + "em", ...(LETRAS[settings.letra] ? { "--editor-font": LETRAS[settings.letra] } : {}) } as React.CSSProperties}>
      <a className="saltar" href="#texto" onClick={(e) => { e.preventDefault(); editorActivo.current?.commands.focus(); }}>{t("a11y.saltar")}</a>
      {a.ideasAbiertas && !hidden && <Ideas ideas={leerIdeas(project.ext)} onClose={() => a.setIdeasAbiertas(false)}
        onAdd={(x) => setProject((p) => ({ ...p, ext: { ...p.ext, ideas: anadirIdea(leerIdeas(p.ext), x) } }))}
        onRemove={(id) => setProject((p) => ({ ...p, ext: { ...p.ext, ideas: quitarIdea(leerIdeas(p.ext), id) } }))}
        ejercicio={() => ejercicio(formatoDe(book, a.selected), settings.lang, Math.random(), current && datosDe(current))}
        onEstado={(id, e) => cambiarIdeas((x) => cambiarEstado(x, id, e))}
        onVincular={(a, b) => cambiarIdeas((x) => vincular(x, a, b))}
        onConvertir={a.convertirIdea} />}
      {!settings.tour && !hidden && <Recorrido sencillo={settings.sencillo} onTab={(id) => tabs.some((x) => x.id === id) && setTab(id)} />}
      <Paleta acciones={() => acciones(a)} />
      {a.operando && <VentanaOperaciones {...a.operando} onAplicar={a.aplicarOperacion} onClose={a.cerrarOperaciones} />}
      {a.citando && <VentanaCitar project={project} capitulo={current} lang={a.bookLang} previa={a.citando.previa} onCitar={a.ponerCita} onVer={a.verFuente} onClose={a.cerrarCitar} />}
      <Barra
        tabs={tabs} tab={tab} onTab={irATab} book={book} scope={scope} tools={a.visibles} host={hostVivo}
        file={{ onNew: a.onNew, onOpen: a.openFile, onSave: a.saveNow, onSaveAs: saveAs, onClose: a.cerrar, onImport: (k) => void importDoc(k, hostVivo()), onExport: (k) => void exportar(k), onExportAll: () => void exportarTodo() }}
        project={{ goal, onGoal: (n) => setProject((p) => ({ ...p, goal: n })), lang: a.bookLang, langs: a.langs, onLang: (lang) => setProject((p) => ({ ...p, lang })), onData: () => openScene((libro ?? book).id),
          onStructure: a.addTemplate, onSceneTpl: tab === "book" && editable && a.sceneTpls.length > 0 ? a.addSceneTemplate : undefined, onAddCard: a.nuevaFicha, onConvert: a.convertir }}
        view={{ workspace: espacio, onWorkspace: irAEspacio, vista, onVista: tab === "book" && editable ? setVista : undefined, tree: a.pequena ? cajon : settings.arbol, onTree: a.alternarArbol, context: panel && tab === "book",
          onContext: () => { setPanel(!(panel && tab === "book")); setTab("book"); }, find: !!buscar && tab === "book",
          session: !!sesion, onSession: () => void (sesion ? terminarSesion() : iniciarSesion()), rest: settings.descanso, onRest: (descanso) => saveSettings({ descanso }),
          onFocus: () => { setTab("book"); setFocus(true); }, simple: settings.sencillo, onSimple: () => saveSettings({ sencillo: !settings.sencillo }) }}
      />
      {focus && settings.tour && <button className="salir-foco ghost" onClick={() => setFocus(false)}>{t("view.exit")}<kbd>Esc</kbd></button>}
      <div className="body">
      <div className="velo" hidden={!cajon} onClick={() => setCajon(false)} />
      {!["settings", "plugins", "guide"].includes(tab) && <Lateral {...a} />}

      <main className="main">
        <Cabecera {...a} />
        <Limite key={tab} origen={"pestaña." + tab}><Paginas {...a} /></Limite>
        {lectura && (
          <div className="conflicto" role="alert">
            <span>{t("lec.aviso")}</span>
            <button onClick={() => location.reload()}>{t("err.reintentar")}</button>
          </div>
        )}
        {conflicto && (
          <div className="conflicto" role="alert">
            <span>{t("w.conflict")}</span>
            <button onClick={() => resolver("disco")}>{t("conflict.disk")}</button>
            <button onClick={() => resolver("mio")}>{t("conflict.mine")}</button>
            <button onClick={saveAs}>{t("file.saveas")}</button>
          </div>
        )}
        <span className="sr" role="status">{a.exportando && t(`exp.${a.exportando.paso}`, { t: a.exportando.titulo })}</span>
        {a.exportando && (
          <div className="conflicto exportando">
            <progress aria-hidden="true" /><span>{t(`exp.${a.exportando.paso}`, { t: a.exportando.titulo })}</span>
            <button onClick={a.cancelarExportacion}>{t("d.cancel")}</button>
          </div>
        )}
        <Estado warn={a.warn} status={a.status} fileName={a.fileName} lectura={lectura} pending={a.pending?.name} onReconnect={a.reconnect} onSaveAs={saveAs}
          sesion={sesion} minutos={sesion ? minutosDe(sesion, new Date()) : 0} descanso={sesion && settings.descanso ? descansoDe(sesion, new Date()) : 0} onSesion={terminarSesion}
          enRacha={racha(project.log, project.dailyGoal, project.ext?.metas?.libres, today())} onRacha={() => setTab("style")}
          sencillo={settings.sencillo} editor={a.editorVisto} nodo={tab === "book" && editable ? current : undefined} hoy={writtenOn(project.log, today())} metaHoy={project.dailyGoal} words={words} goal={goal} escritas={sesion ? escritas(project.log) : 0} />
      </main>
      {panel && tab === "book" && editable && !focus && <Consulta capitulo={current!} cursor={a.escenaVista} fichas={a.sceneCards} cards={a.cards} ext={project.ext} pendientes={a.pendientes} onChange={a.cambiarMeta} onPatch={a.cambiarNodo} onDecidir={a.decidirMencion} onAbrir={abrirFicha} onNota={a.notaAlTexto} onClose={() => setPanel(false)} />}
      {buscar && tab === "book" && <PanelBuscar key="buscar" k={buscar.k} reemplazo={buscar.reemplazo} book={book} actual={current?.id} editor={() => editorActivo.current}
        onOpen={(id, c) => { a.pendiente.current = c; openScene(id); }} onReplaceAll={a.replaceEverywhere} onClose={a.cerrarBuscar} vaciar={() => void proyecto.actual()} />}
      </div>
    </div>
  );
}
