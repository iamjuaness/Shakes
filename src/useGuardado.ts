// Where the project is kept: this computer, its file, the daily copy and the file of the history. Autosave, save, close and conflicts.
import { useEffect, useRef, useState } from "react";
import { crearCopiaCompleta } from "./copiaCompleta";
import { copiarAdjuntos, datosAdjuntos } from "./investigacion/adjuntos";
import { leerFuentes } from "./investigacion/fuentes";
import { unir } from "./core/format/historial";
import { anotar } from "./diagnostico";
import { confirmAsk } from "./dialog";
import { readHandle, respaldar, saveBlob, saveProjectAs } from "./fileio";
import { copiaEn, escribirHistorial, esperaAutoguardado, guardador, leerHistorial, podarCopias, type ArchivoHistorial, type Guardador, type Marca } from "./guardado";
import { t } from "./i18n";
import { activar, claveArchivo, claveVisto, soltar, tomar } from "./locales";
import { safeName } from "./newProject";
import { claveDePosicion } from "./posicion";
import { getBackupDir, useSettings } from "./settings";
import { leerDiccionario } from "./diccionario";
import { almacenIdb, idbGet, idbSet, locales, recentAdd } from "./store";
import { alCerrarVentana, historialDe } from "./tauriFs";
import { snapshot, today, type Project } from "./tree";
import type { Paneles } from "./usePaneles";
import type { Datos } from "./useProyecto";

// The two messages of the status bar.
export function useAvisos() {
  const [status, setStatus] = useState("");
  const [warn, setWarn] = useState("");
  const breve = useRef("");
  const flash = (m: string) => { breve.current = m; setWarn(m); setTimeout(() => setWarn((w) => (w === m ? "" : w)), 6000); }; // avisos de plugins: se borran solos
  const sinFallo = () => setWarn((w) => (w === breve.current ? w : "")); // a good save ends the warning of a bad one. A short notice stays its 6 seconds.
  return { status, setStatus, warn, setWarn, flash, sinFallo };
}

export interface Apertura { initial: Project; handle: any; granted: boolean; dejar?: { current: () => Promise<boolean> }; onClose: () => void }
export function useGuardado({ initial, handle: savedHandle, granted, dejar, onClose }: Apertura, { project, proyecto, setProject, tecleo, olvidarPasos }: Datos, { posicion, mostrarProyecto }: Paneles, { setStatus, setWarn, flash, sinFallo }: ReturnType<typeof useAvisos>, lectura: boolean, hidden: boolean) {
  const { book } = project, settings = useSettings();
  const [fileName, setFileName] = useState("");
  const handle = useRef<any>(granted ? savedHandle : null);
  const [pending, setPending] = useState<any>(savedHandle && !granted ? savedHandle : null); // handle que falta autorizar tras reiniciar
  useEffect(() => { if (handle.current) { setFileName(handle.current.name); vigilar(); } }, []);

  // Escritura en el archivo: en serie y sin pisar lo que haya cambiado fuera (otro equipo, la nube).
  const guarda = useRef<Guardador | null>(null);
  const [conflicto, setConflicto] = useState(false);
  function vigilar() { // se llama al abrir: la marca de partida es la del archivo recién leído
    const h = lectura ? null : handle.current, id = idActual();
    if (h && guarda.current?.h !== h) {
      // solo el archivo de la sesión anterior arrastra la marca guardada; uno recién elegido toma la actual
      const previo = h === savedHandle ? idbGet<(Marca & { name: string }) | null>(claveVisto(id)).then((v) => (v?.name === h.name ? { m: v!.m, h: v!.h, sigue: v!.sigue } : undefined), () => undefined) : undefined;
      guarda.current = guardador(h, previo, (m) => idbSet(claveVisto(id), { name: h.name, ...m }).catch((e) => anotar("guardar.marca", e)), almacenIdb, (texto) => respaldar(texto, id, h));
    }
    return guarda.current!;
  }
  const idActual = () => proyecto.visto().file!.projectId;
  async function aDisco(p: Project, forzar = false) {
    const ok = await vigilar().guardar(p, forzar);
    setConflicto(!ok);
    // Todo lo escrito está en el archivo, salvo que mientras tanto hubiera otro cambio: ese lo marca su propio guardado.
    if (ok && proyecto.actual() === p) await locales.marcar(idActual(), { pendiente: false }).catch((e) => anotar("guardar.lista", e));
    return ok;
  }
  // El archivo cambió fuera: se carga el del disco o se guarda el propio; la otra versión queda en Versiones.
  // A version has the book and the cards. The rest (ideas, trash, goals) is in the complete copy that goes to «Copias apartadas».
  async function resolver(usar: "disco" | "mio") {
    try {
      const h = handle.current, mio = proyecto.actual(), d = await readHandle(h).catch((e) => { anotar("conflicto.leer", e); return null; });
      if (usar === "disco") {
        if (!d) return setWarn(t("w.ilegible"));
        await locales.apartar(idActual(), mio);
        const versions = snapshot({ ...d, versions: unir(mio.versions, d.versions), book: mio.book, cards: mio.cards }, t("snap.mine")).versions;
        if (!(await aDisco({ ...d, versions }, true))) return;
        load({ ...d, versions, file: { ...d.file!, projectId: idActual() } }, handle.current.name);
      } else if (!d) { // the file is damaged (a sync that stopped in the middle): its text stays apart, and the own project goes in its place
        const crudo: string = await h.getFile().then((f: File) => f.text());
        if (crudo.trim()) await locales.apartar(idActual(), crudo);
        await aDisco(mio, true);
      } else {
        await locales.apartar(idActual(), d);
        const p = { ...mio, versions: snapshot({ ...mio, versions: unir(mio.versions, d.versions), book: d.book, cards: d.cards }, t("snap.disk")).versions };
        if (await aDisco(p, true)) setProject(p);
      }
    } catch (e) { anotar("conflicto", e); setWarn(t("w.file")); }
  }

  // Copia diaria en la carpeta de copias (Ajustes), si hubo cambios desde la anterior.
  const copiado = useRef<Project | null>(null);
  const podado = useRef(""); // las copias viejas se revisan una vez al día
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  async function copiar() {
    const p = proyecto.actual(), dir = lectura ? null : await getBackupDir();
    if (!dir || copiado.current === p) return;
    try {
      if ((await dir.queryPermission({ mode: "readwrite" })) !== "granted") return flash(t("w.backupPerm"));
      const hoy = today();
      await copiaEn(dir, p, hoy);
      copiado.current = p;
      if (!settingsRef.current.copiasTodas && podado.current !== hoy) { podado.current = hoy; await podarCopias(dir, p, hoy); }
    } catch (e) { anotar("copia.diaria", e); flash(t("w.backup")); }
  }
  useEffect(() => {
    const primera = setTimeout(copiar, 60_000), cada = setInterval(() => { void copiar(); void guardarHistorial(); }, 10 * 60_000);
    return () => { clearTimeout(primera); clearInterval(cada); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Escritorio: el historial de versiones viaja en un archivo junto al proyecto (SEG-07). Se une al abrir y se escribe al cerrar y
  // cada 10 minutos. Si está pero no se pudo leer, en esta sesión no se escribe encima.
  const historial = useRef<{ archivo: ArchivoHistorial | null; escrito: Project["versions"] | null }>({ archivo: null, escrito: null });
  const enlazarHistorial = async (h: any) => {
    historial.current = { archivo: null, escrito: null };
    try {
      const archivo = lectura ? null : await historialDe(h);
      if (!archivo) return;
      const otras = await leerHistorial(archivo, idActual()), v = proyecto.visto().versions;
      historial.current = { archivo, escrito: unir(otras, v) === otras && unir(v, otras) === v ? v : null }; // iguales: nada que escribir
      setProject((p) => { const versions = unir(p.versions, otras); return versions === p.versions ? p : { ...p, versions }; });
    } catch (e) { anotar("historial.leer", e); }
  };
  useEffect(() => { if (handle.current) void enlazarHistorial(handle.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function guardarHistorial() {
    const { archivo, escrito } = historial.current, { versions } = proyecto.visto();
    if (!archivo || versions === escrito || !versions.length) return;
    try { await escribirHistorial(archivo, idActual(), versions); historial.current.escrito = versions; } catch (e) { anotar("historial.guardar", e); }
  }

  // Autoguardado (600 ms tras el último cambio, y como mucho 3 s tras el primero sin guardar): en este equipo siempre; en el archivo
  // si hay uno autorizado. Los fallos se muestran, no se tragan.
  const sinGuardar = useRef<number | null>(null); // cuándo se hizo el primer cambio aún sin guardar
  const guardado = useRef<Project | null>(initial); // lo último que está a salvo en este equipo
  const fuera = useRef(false); // ya se salió de este proyecto: ningún guardado tardío lo devuelve a la lista
  async function enEquipo(p: Project): Promise<boolean> {
    try { await locales.guardar(p, (handle.current ?? pending)?.name); guardado.current = p; sinFallo(); return true; }
    catch (e) { anotar("autoguardar.navegador", e); setWarn(t("w.idb")); return false; }
  }
  async function volcar(p: Project) {
    if (lectura || fuera.current || p.file!.projectId !== idActual()) return; // «Guardar como» pudo cambiar la identidad mientras esperaba
    sinGuardar.current = null;
    await enEquipo(p);
    if (!handle.current || fuera.current) return;
    try { if (await aDisco(p)) setStatus(t("st.saved", { t: new Date().toLocaleTimeString() })); }
    catch (e) { anotar("autoguardar.archivo", e); setWarn(t("w.file")); }
  }
  const volcarRef = useRef(volcar);
  volcarRef.current = volcar;
  useEffect(() => {
    // The wait starts with the letter, not with the moment when the text left the editor.
    const ahora = Date.now(), { primero, ultimo } = tecleo.current ?? { primero: ahora, ultimo: ahora };
    sinGuardar.current ??= primero;
    const timer = setTimeout(() => void volcarRef.current(proyecto.actual()), esperaAutoguardado(sinGuardar.current, ahora, 600 - (ahora - ultimo)));
    return () => clearTimeout(timer);
  }, [project]);

  // Al salir de la página no hay tiempo de esperar (SEG-02). Al ocultarse se guarda ya; al descargarse, un diario que se escribe al
  // momento y que el próximo arranque aplica. Si el diario no cabe (imágenes grandes), el navegador pregunta antes de cerrar.
  useEffect(() => {
    if (lectura) return;
    let escrito: Project | null = null;
    const falta = () => { const p = proyecto.actual(); return !fuera.current && guardado.current !== p && escrito !== p; };
    const diario = () => { if (falta() && locales.escribirDiario(proyecto.actual())) escrito = proyecto.actual(); };
    const oculta = () => { if (document.visibilityState === "hidden" && falta()) void volcarRef.current(proyecto.actual()); };
    const antes = (e: BeforeUnloadEvent) => { diario(); if (falta()) e.preventDefault(); };
    document.addEventListener("visibilitychange", oculta);
    window.addEventListener("pagehide", diario);
    window.addEventListener("beforeunload", antes);
    alCerrarVentana(async () => { diario(); await Promise.all([volcarRef.current(proyecto.actual()), guardarHistorial()]); diario(); return !falta(); }); // escritorio
    return () => {
      document.removeEventListener("visibilitychange", oculta);
      window.removeEventListener("pagehide", diario);
      window.removeEventListener("beforeunload", antes);
      alCerrarVentana(null);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (hidden) void volcarRef.current(proyecto.actual()); }, [hidden]);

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
    } catch (e) { anotar("reconectar", e); setWarn(t("w.file")); }
  }

  function load(p: Project, name: string) {
    olvidarPasos();
    setFileName(name);
    setProject(p);
    mostrarProyecto(p);
  }

  // Guarda ya (sin esperar al autoguardado de 600 ms); sin archivo asociado abre Guardar como…
  async function saveNow() {
    if (lectura) return;
    if (!handle.current) return void (await saveAs());
    try { if (!(await aDisco(proyecto.actual()))) return; setStatus(t("st.saved", { t: new Date().toLocaleTimeString() })); recentAdd(handle.current); }
    catch (e) { anotar("guardar", e); setWarn(t("w.file")); }
  }

  // Deja el proyecto a salvo antes de cerrarlo o de abrir otro. Con el archivo escrito, la copia de este equipo sobra. Sin archivo, o si
  // no se pudo escribir, se queda en «Sin archivo» de la pantalla de inicio. false: el usuario prefiere seguir en él.
  async function salir(): Promise<boolean> {
    if (lectura) return true;
    const p = proyecto.actual(), id = idActual();
    const aSalvo = await enEquipo(p);
    if (handle.current) {
      const escrito = await aDisco(p).catch((e) => { anotar("cerrar", e); return false; });
      if (escrito) {
        recentAdd(handle.current);
        await copiar();
        await guardarHistorial();
        fuera.current = true;
        await locales.quitar(id).catch((e) => anotar("cerrar.proyecto", e));
        return true;
      }
      if (aSalvo && !(await confirmAsk(t("d.closeFail")))) return false;
    }
    if (!aSalvo && !(await confirmAsk(t("d.sinCopia"), t("d.cerrarSin")))) return false;
    await copiar();
    fuera.current = true;
    await locales.marcar(id, { abierto: false }).catch((e) => anotar("cerrar.proyecto", e));
    return true;
  }
  if (dejar) dejar.current = salir;
  const cerrar = async () => { if (await salir()) onClose(); };

  // Con un archivo ya abierto, la copia es otro proyecto: lleva su propia identidad y el mismo historial, y el original se queda como está.
  async function saveAs() {
    if (lectura) return;
    try {
      const r = await saveProjectAs(proyecto.actual(), book.title);
      if (!r) return;
      if (!r.handle) return setStatus(t("st.downloaded", { t: new Date().toLocaleTimeString() }));
      const anterior = handle.current ?? pending;
      if (anterior && !(await anterior.isSameEntry?.(r.handle)?.catch(() => false))) {
        const viejo = idActual(), nuevo = crypto.randomUUID();
        // «Guardar como» is the way out when this computer or the old file fails: no failure here stops the new file.
        const sigue = (origen: string) => (e: unknown) => { anotar(origen, e); return false; };
        if (handle.current && !conflicto) await aDisco(proyecto.actual()).catch(sigue("guardar-como.original")); // el original se queda con lo último escrito
        const p = proyecto.actual(), copia: Project = { ...p, file: { ...p.file!, projectId: nuevo } };
        const enCasa = await locales.guardar(copia, r.handle.name).then(() => true, sigue("guardar-como.equipo"));
        await idbSet(claveDePosicion(nuevo), posicion.current).catch(sigue("guardar-como.posicion"));
        await copiarAdjuntos(viejo, nuevo).catch((e) => anotar("adjuntos.copiar", e)); // without them, the app asks where the PDF is
        await tomar(nuevo);
        activar(nuevo);
        setProject((x) => ({ ...x, file: { ...x.file!, projectId: nuevo } })); // `vigilar` y los guardados que sigan ya usan la identidad nueva
        if (enCasa) await locales.quitar(viejo).catch(sigue("guardar-como.quitar")); // without the copy, the old one is the only text in this computer
        soltar(viejo);
      }
      handle.current = r.handle;
      vigilar();
      void enlazarHistorial(r.handle);
      setFileName(r.handle.name);
      setPending(null);
      idbSet(claveArchivo(idActual()), r.handle).catch((e) => anotar("guardar.archivo", e));
      recentAdd(r.handle);
      setConflicto(false);
      // Proyecto recién creado («Sin título»): toma el nombre del archivo, como en Word. Copia nueva = dispara el autoguardado.
      const nombre = r.handle.name.replace(/\.(shks|shakes)$/i, "");
      setProject((p) => (p.book.title === t("wl.untitled") && nombre ? { ...p, book: { ...p.book, title: nombre } } : { ...p }));
    } catch (e) { anotar("guardar-como", e); setWarn(t("w.file")); }
  }

  async function exportarTodo() {
    try {
      const p = proyecto.actual(), { datos: pdfs, faltan } = await datosAdjuntos(p.file!.projectId, leerFuentes(p.ext)), datos = await crearCopiaCompleta(p, leerDiccionario(), pdfs);
      const n = await saveBlob(`${safeName(book.title) || "Shakes"} - ${t("file.copiaCompleta.nombre")}.zip`, new Blob([datos as BlobPart], { type: "application/zip" }));
      if (n) setStatus(t("st.exported", { n }));
      if (n && faltan.length) flash(t("pdf.faltan", { l: faltan.join(", ") }));
    } catch (e) { anotar("copia.completa", e); flash(t("w.export")); }
  }
  return { fileName, pending, conflicto, resolver, reconnect, saveNow, saveAs, cerrar, exportarTodo };
}
