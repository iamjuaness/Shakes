// Almacén del navegador en IndexedDB (sin el tope de ~5 MB de localStorage). Guarda los proyectos (locales.ts) y sus archivos.
import { revivir } from "./tauriFs";
import { anotar } from "./diagnostico";
import { claveArchivo, crearLocales } from "./locales";
import type { Project } from "./tree";
const open = () =>
  new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open("shakes", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await open();
  return new Promise((res, rej) => {
    const r = db.transaction("kv").objectStore("kv").get(key);
    r.onsuccess = () => res(revivir(r.result)); // handles de escritorio guardados como datos -> vivos
    r.onerror = () => rej(r.error);
  });
}

// Todo lo que haga `f` es una sola operación: termina entera o no cambia nada.
let vacio = false; // the user deleted all the data: this page, which still has a project open, writes no more until it loads again
async function escribir(f: (s: IDBObjectStore) => void): Promise<void> {
  if (vacio) return;
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction("kv", "readwrite");
    f(t.objectStore("kv"));
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
export const idbSet = (key: string, value: unknown) => escribir((s) => s.put(value, key));
export function vaciar(): Promise<void> { const r = escribir((s) => s.clear()); vacio = true; return r.catch((e) => { vacio = false; throw e; }); }
export const idbDel = (key: string) => escribir((s) => s.delete(key));
export const idbCambiar = (key: string, f: (v: any) => unknown) => escribir((s) => { const r = s.get(key); r.onsuccess = () => s.put(f(r.result), key); });
export async function idbClaves(): Promise<string[]> {
  const db = await open();
  return new Promise((res, rej) => {
    const r = db.transaction("kv").objectStore("kv").getAllKeys();
    r.onsuccess = () => res(r.result.map(String));
    r.onerror = () => rej(r.error);
  });
}

// Proyectos recientes: nombre + handle del archivo (para reabrirlos desde la pantalla de inicio). Máx. 8, el último primero.
export interface Recent { name: string; handle: any; at: number }
export const recentList = async (): Promise<Recent[]> => (await idbGet<Recent[]>("recent").catch((e) => anotar("recientes.leer", e))) ?? [];
export async function recentAdd(handle: any): Promise<void> {
  if (!handle?.name) return; // sin handle (descarga) no se puede reabrir
  const keep: Recent[] = [];
  for (const r of await recentList()) if (!(await r.handle.isSameEntry?.(handle).catch(() => false))) keep.push(r);
  await idbSet("recent", [{ name: handle.name, handle, at: Date.now() }, ...keep].slice(0, 20)).catch((e) => anotar("recientes.guardar", e));
}
export const recentRemove = async (r: Recent) => idbSet("recent", (await recentList()).filter((x) => x.name !== r.name || x.at !== r.at)).catch((e) => anotar("recientes.quitar", e));

// Almacén de las versiones de cada proyecto (clave `rev:<projectId>`); lo usan el guardado y la lectura de archivos.
export const almacenIdb = { get: (k: string) => idbGet<unknown>(k), set: idbSet };

// Proyectos guardados en este equipo.
const texto = (() => { try { return localStorage; } catch { return null; } })();
const diario = texto && { getItem: (k: string) => texto.getItem(k), setItem: (k: string, v: string) => { if (!vacio) texto.setItem(k, v); }, removeItem: (k: string) => texto.removeItem(k) };
export const locales = crearLocales({ ...almacenIdb, borrar: idbDel, cambiar: idbCambiar, claves: idbClaves }, diario);

// Un proyecto listo para mostrarse. `granted`: su archivo aún tiene permiso. `lectura`: otra pestaña lo está escribiendo.
export interface Abierto { project: Project; handle: any; granted: boolean; lectura: boolean }
export async function abrirLocal(id: string, lectura: boolean): Promise<Abierto | null> {
  const project = await locales.leer(id);
  if (!project) return null;
  let handle: any = null, granted = false;
  try {
    handle = (await idbGet(claveArchivo(id))) ?? null;
    granted = !!handle && (await handle.queryPermission({ mode: "readwrite" })) === "granted";
  } catch (e) { anotar("arranque.archivo", e); }
  return { project, handle, granted, lectura };
}
