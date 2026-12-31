// Proyectos guardados en este equipo (SEG-01): cada uno en sus propias claves, así abrir, crear o cerrar uno nunca toca otro.
// `proj:<id>` el proyecto sin versiones, `rev:<id>` sus versiones, `handle:<id>` su archivo, `visto:<id>` la marca del archivo
// y `locales` la lista. El diario (SEG-02) guarda lo último escrito cuando la página se cierra sin tiempo para IndexedDB.
// Sin imports de la app: el almacén se recibe. Test: node src/locales.test.ts
import { abrirVersiones, claveVersiones, conAviso, guardarVersiones, type Almacen } from "./core/format/archivo.ts";
import { unir } from "./core/format/historial.ts";
import { anotar as apuntar } from "./diagnostico.ts";
import { t } from "./i18n.ts";
import { claveDePosicion } from "./posicion.ts";
import { esObjeto, esquemaDe, sanearProyecto } from "./core/format/migrar.ts";
import { ESQUEMA, nuevaMeta, snapshot, totalWords, type Project, type Version } from "./tree.ts";

// pendiente: hay cambios que no están en un archivo. abierto: no se cerró, así que se reabre al arrancar.
export interface Local { projectId: string; titulo: string; palabras: number; modificado: string; archivo?: string; pendiente: boolean; abierto: boolean }
export interface Kv extends Almacen {
  borrar(k: string): Promise<void>;
  cambiar(k: string, f: (v: any) => unknown): Promise<void>; // leer y escribir en una sola operación: dos pestañas no se pisan
  claves(): Promise<string[]>;
}
type Texto = Pick<Storage, "getItem" | "setItem" | "removeItem">;
interface Diario { at: string; proyecto: Omit<Project, "versions"> }

export const claveProyecto = (id: string) => `proj:${id}`;
export const claveArchivo = (id: string) => `handle:${id}`;
export const claveVisto = (id: string) => `visto:${id}`;
export const claveAdjuntos = (id: string) => `pdf:${id}:`; // the start of the keys of its PDFs (INV-03)
const claveDiario = (id: string) => `shakes.diario:${id}`;
const nuevoId = () => crypto.randomUUID();
const sinVersiones = ({ versions: _, ...p }: Project) => p;
const idDe = (p: Project) => p.file!.projectId;
// Do two projects have the same work of the user? The order of the keys, the last place and the notices do not count.
const enOrden = (_: string, v: unknown) => (esObjeto(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
const trabajo = ({ book, cards, goal, dailyGoal, log, ext = {} }: Project) => JSON.stringify([book, cards, goal, dailyGoal, log, { ...ext, migracion: undefined }], enOrden);

export type Locales = ReturnType<typeof crearLocales>;
export function crearLocales(kv: Kv, ls: Texto | null, ahora = () => new Date().toISOString()) {
  const versiones = new Map<string, Version[]>(); // las últimas leídas o escritas de cada proyecto: solo se escriben si cambian
  let cola: Promise<unknown> = Promise.resolve();

  // The dates put the saves in order. If the clock of the computer goes back, a new date is still later than each date that the app wrote or read.
  let ultima = 0;
  const ver = (at: unknown) => { const n = typeof at === "string" ? Date.parse(at) : NaN; if (n > ultima) ultima = n; };
  const marca = () => new Date((ultima = Math.max(Date.parse(ahora()), ultima + 1))).toISOString();

  const lista = async (): Promise<Local[]> => { const v = await kv.get("locales"), l = (Array.isArray(v) ? v : []).filter((l) => esObjeto(l) && typeof l.projectId === "string"); for (const x of l) ver(x.modificado); return l; };
  const marcar = (id: string, cambio: Partial<Local>) => kv.cambiar("locales", (v) => (Array.isArray(v) ? v : []).map((l) => (l?.projectId === id ? { ...l, ...cambio } : l)));
  const anotar = (l: Local) => kv.cambiar("locales", (v) => [...(Array.isArray(v) ? v : []).filter((x) => x?.projectId !== l.projectId), l]);
  const crudo = (id: string): string | null => { try { return ls?.getItem(claveDiario(id)) ?? null; } catch { return null; } };
  const diarioDe = (id: string): Diario | null => { try { const d = JSON.parse(crudo(id) ?? "null"); ver(d?.at); return typeof d?.at === "string" ? d : null; } catch { return null; } };
  const borrarDiario = (id: string) => { try { ls?.removeItem(claveDiario(id)); } catch { /* sin almacenamiento no hay diario */ } };
  // Before the app writes in the format 3, a copy of what the 2.x left. It is not the key of the file (`bak:<id>`): the two can be different.
  const respaldar = async (id: string, raw: any) => { if (esquemaDe(raw) < ESQUEMA) await kv.set(`bak:${id}:local`, { at: ahora(), texto: JSON.stringify(raw) }); };
  const nuevo = async (id: string): Promise<Diario | null> => {
    const d = diarioDe(id);
    return d && d.at > ((await lista()).find((l) => l.projectId === id)?.modificado ?? "") ? d : null;
  };

  return {
    lista, marcar,
    // El proyecto tal como está guardado, sin interpretar: para descargarlo si está dañado.
    bruto: (id: string) => kv.get(claveProyecto(id)),

    // Guarda en serie: una escritura vieja nunca termina después de una nueva. Queda pendiente hasta que se escriba su archivo.
    guardar(p: Project, archivo?: string): Promise<void> {
      const id = idDe(p), previo = crudo(id);
      if (previo) diarioDe(id); // its date
      const at = marca();
      const r = cola.then(async () => {
        if (versiones.get(id) !== p.versions) { await guardarVersiones(kv, id, p.versions); versiones.set(id, p.versions); }
        await kv.set(claveProyecto(id), sinVersiones(p));
        await anotar({ projectId: id, titulo: p.book.title, palabras: totalWords(p.book), modificado: at, ...(archivo ? { archivo } : {}), pendiente: true, abierto: true });
        if (previo && crudo(id) === previo) borrarDiario(id); // this save has what the journal had. A journal that came during the save is newer and stays.
      });
      cola = r.catch(() => {});
      return r;
    },

    // null: no hay nada guardado con ese id. Lanza si lo hay y no se puede leer: nunca devuelve un proyecto vacío en su lugar.
    async leer(id: string): Promise<Project | null> {
      const raw = await kv.get(claveProyecto(id)), d = await nuevo(id);
      const delDiario = sanearProyecto(d?.proyecto, nuevoId), p = delDiario ?? sanearProyecto(raw, nuevoId);
      if (p) await respaldar(id, delDiario ? d!.proyecto : raw);
      if (!p) { if (raw === undefined || raw === null) return null; throw new Error(t("arc.dañado")); }
      const { versions, apartado } = await abrirVersiones(kv, id);
      versiones.set(id, versions);
      return { ...p, versions, ...(apartado ? { ext: conAviso(p.ext) } : {}), file: { ...nuevaMeta(), ...p.file, projectId: id } };
    },
    // Lo que se abre desde un archivo (o recién creado) pasa a guardarse en este equipo con sus propias claves. Si ahí ya había trabajo
    // de ese proyecto que no llegó a ningún archivo, no se pisa: se abre ese trabajo y el guardador avisa de que el archivo es distinto.
    // Without a file, the project that opens wins, and the one that was here goes complete to «Copias apartadas». The versions of the two stay.
    async adoptar(project: Project, handle: any): Promise<Project> {
      const id = idDe(project);
      let previo: Project | null = null;
      if (await this.pendiente(id)) {
        try { previo = await this.leer(id); } catch (e) { apuntar("abrir.pendiente", e); await this.apartar(id); }
      }
      if (previo && trabajo(previo) === trabajo(project)) previo = null;
      const versions = unir(project.versions, previo?.versions ?? (await abrirVersiones(kv, id)).versions);
      project = { ...project, versions };
      if (!previo) await kv.set(claveVisto(id), null); // archivo recién abierto: su fecha actual es la de referencia
      else if (handle) {
        const visto = await kv.get(claveVisto(id));
        if (visto?.name !== handle.name) await kv.set(claveVisto(id), { name: handle.name, m: -1, h: "" }); // nunca coincide: lo resuelve el usuario
        project = { ...previo, versions };
      } else {
        await this.apartar(id, previo);
        project = { ...project, versions: snapshot({ ...project, book: previo.book, cards: previo.cards }, t("snap.local")).versions };
      }
      await this.guardar(project, handle?.name);
      await kv.set(claveArchivo(id), handle);
      return project;
    },
    // true: hay texto de este proyecto que no está en ningún archivo.
    pendiente: async (id: string) => !!(await lista()).find((l) => l.projectId === id)?.pendiente || !!(await nuevo(id)),

    // Las versiones se quedan si el proyecto tiene archivo: son su historial.
    async quitar(id: string, conVersiones = false): Promise<void> {
      await cola;
      for (const k of [claveProyecto(id), claveArchivo(id), claveVisto(id), ...(conVersiones ? [claveVersiones(id), claveDePosicion(id), ...(await kv.claves()).filter((x) => x.startsWith(claveAdjuntos(id)))] : [])]) await kv.borrar(k);
      if (conVersiones) versiones.delete(id);
      await kv.cambiar("locales", (v) => (Array.isArray(v) ? v : []).filter((l) => l?.projectId !== id));
      borrarDiario(id);
    },
    // Lo dañado se copia aparte antes de que otro proyecto con el mismo id use su clave.
    // `otro`: a project, or the text of a file, that goes out in place of what is stored. Its versions are in the history.
    async apartar(id: string, otro?: Project | string): Promise<void> { await kv.set(`rescate:${marca()}`, otro === undefined ? await kv.get(claveProyecto(id)) : typeof otro === "string" ? otro : sinVersiones(otro)); },

    // Escritura síncrona: termina aunque la página se cierre. false: no cupo.
    // Se guarda el proyecto entero y no solo el capítulo: así tampoco se pierden una ficha o un título recién cambiados.
    escribirDiario(p: Project): boolean {
      try { ls!.setItem(claveDiario(idDe(p)), JSON.stringify({ at: marca(), proyecto: sinVersiones(p) } satisfies Diario)); return true; } catch { return false; }
    },

    // Pasa el proyecto único de la 2.1 (`project`, `handle`, `visto`) a sus claves. Borra lo antiguo solo tras comprobar lo nuevo.
    // Devuelve el id del proyecto migrado: es el que estaba abierto.
    async migrar(): Promise<string | null> {
      const viejas = ["project", "handle", "visto"];
      let raw = await kv.get("project"), de1x = false;
      if (raw === undefined && (await kv.get("locales")) === undefined) { // antes de IndexedDB el libro vivía en localStorage
        try { raw = JSON.parse(ls?.getItem("shakes.book") ?? "null"); de1x = !!raw; } catch { raw = null; }
      }
      if (raw === undefined || raw === null) { if (raw === null) for (const k of viejas) await kv.borrar(k); return null; }
      const p = sanearProyecto(raw, nuevoId); // null: dañado. Se guarda tal cual y el arranque ofrece recuperarlo.
      let id = p?.file?.projectId || nuevoId();
      if (p) await respaldar(id, raw);
      let valor: any = p ? { ...sinVersiones(p), file: { ...nuevaMeta(), ...p.file, projectId: id } } : raw;
      const previo = await kv.get(claveProyecto(id));
      if (previo !== undefined && JSON.stringify(previo) !== JSON.stringify(valor)) { // ya hay otro texto con ese id: se conservan los dos
        id = nuevoId();
        if (p) valor = { ...valor, file: { ...valor.file, projectId: id } };
      }
      if (p?.versions.length) await guardarVersiones(kv, id, p.versions);
      await kv.set(claveProyecto(id), valor);
      const handle = await kv.get("handle"), visto = await kv.get("visto");
      if (handle) await kv.set(claveArchivo(id), handle);
      if (visto) await kv.set(claveVisto(id), visto);
      const palabras = p ? totalWords(p.book) : 0;
      await anotar({ projectId: id, titulo: p?.book.title ?? "", palabras, modificado: ahora(), ...(handle?.name ? { archivo: handle.name } : {}), pendiente: true, abierto: true });
      const leido = await kv.get(claveProyecto(id));
      if (p ? leido?.file?.projectId !== id || totalWords(leido.book) !== palabras : !leido) throw new Error(t("arc.copiaDistinta"));
      for (const k of viejas) await kv.borrar(k);
      if (de1x) ls?.removeItem("shakes.book");
      return id;
    },
    // Un proyecto guardado que no está en la lista (cierre a mitad de una escritura) vuelve a aparecer.
    async repasar(): Promise<void> {
      const ids = new Set((await lista()).map((l) => l.projectId));
      for (const k of await kv.claves()) {
        if (!k.startsWith("proj:") || ids.has(k.slice(5))) continue;
        const p = sanearProyecto(await kv.get(k), nuevoId);
        await anotar({ projectId: k.slice(5), titulo: p?.book.title ?? "", palabras: p ? totalWords(p.book) : 0, modificado: ahora(), pendiente: true, abierto: false });
      }
    },
  };
}

// ---------- Qué proyecto tiene esta pestaña ----------
// Cada pestaña recuerda el suyo aunque se recargue.
const ACTIVO = "shakes.activo";
export const activo = (): string | null => { try { return sessionStorage.getItem(ACTIVO); } catch { return null; } };
export const activar = (id: string | null) => { try { if (id) sessionStorage.setItem(ACTIVO, id); else sessionStorage.removeItem(ACTIVO); } catch { /* solo vale para recargar */ } };

// Un cerrojo por proyecto: dos pestañas no escriben el mismo. El navegador lo suelta si la pestaña se cierra o falla.
const cerrojos = new Map<string, () => void>();
export async function tomar(id: string, espera = 0): Promise<boolean> {
  if (cerrojos.has(id) || typeof navigator === "undefined" || !navigator.locks) return true; // sin cerrojos en el sistema no hay forma de saberlo
  return new Promise((res) => {
    const pedido: LockOptions = espera ? { signal: AbortSignal.timeout(espera) } : { ifAvailable: true };
    navigator.locks.request(`shakes:${id}`, pedido, (l) => {
      if (!l) return res(false);
      return new Promise<void>((soltar) => { cerrojos.set(id, soltar); res(true); });
    }).catch(() => res(false));
  });
}
// Is another tab or window with a project open? It would write its project again after this one deletes the data.
export async function hayOtras(): Promise<boolean> {
  const { held = [] } = (await navigator.locks?.query()) ?? {};
  return held.some((l) => l.name?.startsWith("shakes:") && !cerrojos.has(l.name.slice(7)));
}
export const soltar = (id: string) => { cerrojos.get(id)?.(); cerrojos.delete(id); };
