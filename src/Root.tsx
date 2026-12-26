import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Session, Welcome } from "./Welcome";
import { abrirLocal, idbGet, idbSet, locales, recentAdd, type Abierto } from "./store";
import { activar, activo, claveArchivo, claveVisto, soltar, tomar } from "./locales";
import { readHandle } from "./fileio";
import { snapshot, type Project } from "./tree";
import { APP_VERSION, UpdateBar } from "./SettingsPanel";
import { Update, checkUpdate } from "./update";
import { isDark, useSettings, useSystemDark } from "./settings";
import { enTauri, pintarFondo } from "./tauriFs";
import { t } from "./i18n";
import { DialogHost } from "./dialog";
import { anotar } from "./diagnostico";
import { Loading } from "./ui/States";
import { useVersionNueva } from "./web/version";

// El editor (TipTap y las herramientas) se carga al abrir un proyecto: la pantalla de inicio arranca antes.
const App = lazy(() => import("./App"));

const mismoTexto = (a: Project, b: Project) => JSON.stringify([a.book, a.cards]) === JSON.stringify([b.book, b.cards]);

// Lo que se abre desde un archivo (o recién creado) pasa a guardarse en este equipo con sus propias claves. Si ahí ya había texto
// de ese proyecto que no llegó a ningún archivo, no se pisa: se abre ese texto y el guardador avisa de que el archivo es distinto.
async function alEquipo({ project, handle }: Session): Promise<Project> {
  const id = project.file!.projectId;
  let previo: Project | null = null;
  if (await locales.pendiente(id)) {
    try { previo = await locales.leer(id); } catch (e) { anotar("abrir.pendiente", e); await locales.apartar(id); }
  }
  if (previo && mismoTexto(previo, project)) previo = null;
  if (!previo) await idbSet(claveVisto(id), null); // archivo recién abierto: su fecha actual es la de referencia
  else if (handle) {
    const visto = await idbGet<{ name: string }>(claveVisto(id));
    if (visto?.name !== handle.name) await idbSet(claveVisto(id), { name: handle.name, m: -1, h: "" }); // nunca coincide: lo resuelve el usuario
    project = previo;
  } else project = { ...project, versions: snapshot({ ...project, book: previo.book, cards: previo.cards }, t("snap.local")).versions };
  await locales.guardar(project, handle?.name);
  await idbSet(claveArchivo(id), handle);
  return project;
}

// Sin sesión no hay proyecto: se muestra la pantalla de inicio.
export default function Root({ inicial }: { inicial: Abierto | null }) {
  const settings = useSettings(); // re-renderiza toda la app al cambiar idioma o tema
  const dark = isDark(settings, useSystemDark());
  // Aquí (no en App) para que también cambie en la pantalla de inicio y sus Ajustes.
  useLayoutEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; document.documentElement.style.colorScheme = dark ? "dark" : "light"; }, [dark]);
  useLayoutEffect(() => { document.documentElement.dataset.density = settings.densidad; document.documentElement.style.setProperty("--ui-scale", String(settings.escala)); }, [settings.densidad, settings.escala]);
  // Escritorio: la barra de título de Windows sigue el mismo tema (null = el del sistema).
  useEffect(() => { if (enTauri()) import("@tauri-apps/api/window").then((m) => m.getCurrentWindow().setTheme(settings.theme === "auto" ? null : settings.theme)).catch((e) => anotar("tema", e)); }, [settings.theme]);
  useEffect(() => { if (enTauri()) pintarFondo().catch((e) => anotar("tema", e)); }, [dark]);
  const [s, setS] = useState<(Abierto & { n: number }) | null>(inicial && { ...inicial, n: 0 });
  // App deja aquí cómo salir de su proyecto: lo guarda todo y responde si se puede seguir.
  const dejar = useRef<() => Promise<boolean>>(async () => true);
  const [creating, setCreating] = useState(false);
  const [update, setUpdate] = useState<Update | null>(null);
  const [hidden, setHidden] = useState(false);
  const [notes, setNotes] = useState(false);
  useEffect(() => { if (settings.checkUpdates && enTauri()) checkUpdate(APP_VERSION).then(setUpdate).catch((e) => anotar("actualizar", e)); }, [settings.checkUpdates]); // sin red: en silencio
  const nueva = useVersionNueva(), [luego, setLuego] = useState(false); // the web version (NUC-06)
  const web = nueva && !luego && (
    <div className="updatebar" role="status">
      <span>{t("up.web")}</span><span className="spacer" />
      <button className="on" onClick={nueva}>{t("up.web.recargar")}</button>
      <button onClick={() => setLuego(true)}>{t("up.later")}</button>
    </div>
  );
  const bar = update && !hidden && (
    <>
      <UpdateBar update={update} onHide={() => setHidden(true)} onNotes={() => setNotes((v) => !v)} />
      {notes && <div className="updatenotes"><pre className="changelog">{update.notes || t("up.notes")}</pre></div>}
    </>
  );
  // Con «Nuevo» la App queda montada (oculta) debajo de la pantalla de inicio: al volver sigue igual. Antes se desmontaba
  // y al volver se recreaba con el proyecto de cuando se abrió, y el autoguardado pisaba el archivo con esa copia vieja.
  const mostrar = (x: Abierto, id: string) => { activar(id); setS({ ...x, n: (s?.n ?? 0) + 1 }); setCreating(false); };
  // Antes de abrir otro proyecto, el que estaba queda guardado. `false`: el usuario prefiere no salir de él.
  async function salir(): Promise<boolean> {
    if (!s) return true;
    const id = activo();
    if (!(await dejar.current())) return false;
    if (id) soltar(id);
    return true;
  }
  async function abrir(x: Session) {
    const id = x.project.file!.projectId, mismo = !!s && activo() === id;
    if (!(await salir())) return;
    if (mismo && x.handle) { // al salir se escribió lo último: lo leído antes ya es viejo
      try { x = { ...x, project: await readHandle(x.handle) }; } catch (e) { alCerrar(); throw e; }
    }
    const lectura = !(await tomar(id));
    if (!lectura) {
      try { x = { ...x, project: await alEquipo(x) }; } catch (e) { anotar("guardar.proyecto", e); } // sin almacén se escribe igual: App avisa en cada guardado
    }
    recentAdd(x.handle);
    // Un proyecto sin archivo solo vive en el navegador: se le pide que no lo borre si le falta espacio (SEG-03).
    if (!x.handle && !enTauri()) navigator.storage?.persisted?.().then((si) => si || navigator.storage.persist()).catch((e) => anotar("almacen.fijar", e));
    mostrar({ ...x, granted: true, lectura }, id);
  }
  // Lanza si no se puede leer: entonces el proyecto actual sigue abierto.
  async function abrirGuardado(id: string) {
    const x = await abrirLocal(id, !(await tomar(id))).catch((e) => { soltar(id); throw e; });
    if (!x) { soltar(id); throw new Error("Ya no está en este equipo."); }
    if (await salir()) mostrar(x, id); else soltar(id);
  }
  const alCerrar = () => { const id = activo(); if (id) soltar(id); activar(null); setS(null); };
  return <>
    {bar}{web}
    <DialogHost />
    {(!s || creating) && <Welcome update={update} onUpdate={setUpdate} onCancel={s ? () => setCreating(false) : undefined} onOpen={abrir} onOpenLocal={abrirGuardado} />}
    {s && <div style={{ display: creating ? "none" : "contents" }}>
      <Suspense fallback={<Loading text={t("w.loading")} />}>
        <App key={s.n} hidden={creating} initial={s.project} handle={s.handle} granted={s.granted} lectura={s.lectura} dejar={dejar} update={update} onUpdate={setUpdate} onNew={() => setCreating(true)} onOpen={abrir} onClose={alCerrar} />
      </Suspense>
    </div>}
  </>;
}
