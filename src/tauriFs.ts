// Escritorio (Tauri): sustituye la File System Access API del WebView por diálogos y archivos nativos. En el WebView
// esa API pedía permisos con aspecto de web («este sitio podrá…», «localhost») y abría los diálogos minimizados.
// Imita lo justo de la API (showOpenFilePicker, showSaveFilePicker, showDirectoryPicker y los handles), así App,
// Welcome y los plugins funcionan igual en el navegador y en escritorio. Los handles se guardan en IndexedDB como
// datos ({__tauri, path}) y `revivir` los reconstruye al leerlos.
import { invoke } from "@tauri-apps/api/core";
import { anotar } from "./diagnostico";
import { open, save } from "@tauri-apps/plugin-dialog";
import { exists, mkdir, readDir, readFile, readTextFile, remove, stat } from "@tauri-apps/plugin-fs";

// Antes de cerrar la ventana se espera a que el proyecto quede guardado, con un tope para no quedarse sin cerrar.
// Se vigila desde el arranque y no desde App: Tauri conserva el oyente de una página recargada, y sin otro nuevo la ventana no se cerraría.
let antesDeCerrar: (() => Promise<unknown>) | null = null;
export const alCerrarVentana = (f: typeof antesDeCerrar) => { antesDeCerrar = f; };
// Before the installer closes the app (it does not wait). false: there is work that is not in this computer yet.
export const ponerASalvo = async (): Promise<boolean> => { try { return (await antesDeCerrar?.()) !== false; } catch (e) { anotar("ventana.cerrar", e); return false; } };
export const vigilarCierre = async () => (await import("@tauri-apps/api/window")).getCurrentWindow().onCloseRequested(async () => {
  await Promise.race([Promise.resolve(antesDeCerrar?.()).catch((e) => anotar("ventana.cerrar", e)), new Promise((r) => setTimeout(r, 5000))]);
});

// The window starts hidden (tauri.conf.json). If it opens before the first screen, Windows shows a black window with a white rectangle.
export async function mostrarVentana() {
  await pintarFondo().catch((e) => anotar("ventana.fondo", e));
  const raiz = document.getElementById("root")!, medida = new Promise((r) => { addEventListener("resize", r, { once: true }); setTimeout(r, 300); });
  // The window gets its full size when it opens. The page waits for that size with `opacity`, which keeps the focus.
  raiz.style.opacity = "0";
  try {
    await (await import("@tauri-apps/api/window")).getCurrentWindow().show();
    await medida;
  } finally { raiz.style.opacity = ""; }
}
// The window behind the page gets the color of the page. It is white by default: a flash with a dark theme.
export async function pintarFondo() {
  const c = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(getComputedStyle(document.body).backgroundColor);
  if (c) await (await import("@tauri-apps/api/webviewWindow")).getCurrentWebviewWindow().setBackgroundColor([+c[1], +c[2], +c[3]]);
}

export const enTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const nombre = (p: string) => p.split(/[\\/]/).pop() ?? p;
const unir = (dir: string, n: string) => dir.replace(/[\\/]+$/, "") + (dir.includes("\\") ? "\\" : "/") + n;
const abortar = () => new DOMException("Cancelado", "AbortError");
const noExiste = (n: string) => new DOMException(`No existe «${n}»`, "NotFoundError");

class ArchivoNativo {
  __tauri = "file" as const;
  kind = "file" as const;
  path: string;
  name: string;
  constructor(path: string) { this.path = path; this.name = nombre(path); }
  async getFile() {
    const p = this.path, name = this.name;
    const lastModified = await stat(p).then((i) => i.mtime?.getTime(), () => undefined); // para detectar cambios externos
    // The system says an error with its own words. The save must know if the file is not there: only then it writes without a comparison.
    const texto = () => readTextFile(p).catch(async (e) => { throw (await exists(p).catch(() => true)) ? e : noExiste(name); });
    return { name, lastModified, text: texto, arrayBuffer: async () => (await readFile(p)).buffer };
  }
  // Acumula lo escrito y lo vuelca al cerrar (texto o bytes, como un FileSystemWritableFileStream). El comando propio escribe un temporal
  // y lo renombra: si algo falla, el archivo anterior sigue entero.
  async createWritable() {
    const partes: BlobPart[] = [];
    const p = this.path;
    return {
      write: async (d: BlobPart) => { partes.push(d); },
      close: async () => invoke("escribir_atomico", new Uint8Array(await new Blob(partes).arrayBuffer()), { headers: { path: encodeURIComponent(p) } }),
    };
  }
  async queryPermission() { return "granted"; } // el alcance lo da el diálogo (y persisted-scope lo recuerda)
  async requestPermission() { return "granted"; }
  async isSameEntry(o: { path?: string }) { return o?.path === this.path; }
}

class CarpetaNativa {
  __tauri = "dir" as const;
  kind = "directory" as const;
  path: string;
  name: string;
  constructor(path: string) { this.path = path; this.name = nombre(path); }
  async getDirectoryHandle(n: string, o?: { create?: boolean }) {
    const p = unir(this.path, n);
    if (!(await exists(p))) { if (!o?.create) throw noExiste(n); await mkdir(p, { recursive: true }); }
    return new CarpetaNativa(p);
  }
  async getFileHandle(n: string, o?: { create?: boolean }) {
    const p = unir(this.path, n);
    if (!o?.create && !(await exists(p))) throw noExiste(n); // al crear no se deja un archivo vacío: nace al escribirlo
    return new ArchivoNativo(p);
  }
  async removeEntry(n: string) { await remove(unir(this.path, n)); }
  async *values() {
    for (const e of await readDir(this.path)) yield e.isDirectory ? new CarpetaNativa(unir(this.path, e.name)) : new ArchivoNativo(unir(this.path, e.name));
  }
  async queryPermission() { return "granted"; }
  async requestPermission() { return "granted"; }
  async isSameEntry(o: { path?: string }) { return o?.path === this.path; }
}

// Carpeta que contiene un archivo abierto en escritorio (en el navegador un archivo no sabe dónde está: null).
export const carpetaDe = (h: { path?: string } | null | undefined): CarpetaNativa | null => {
  const p = h?.path?.replace(/[\\/][^\\/]*$/, "");
  return p ? new CarpetaNativa(p) : null;
};

// El historial de versiones junto a un proyecto abierto en escritorio: `<nombre>.shks-historial`. null en el navegador.
// El usuario solo eligió el .shks: el comando propio da acceso a ese otro archivo y a ninguno más.
export async function historialDe(h: any): Promise<{ leer(): Promise<Uint8Array | null>; escribir(b: Uint8Array): Promise<unknown> } | null> {
  if (h?.__tauri !== "file") return null;
  const path: string = await invoke("permitir_historial", { path: h.path });
  return {
    leer: async () => ((await exists(path)) ? readFile(path) : null),
    escribir: (b) => invoke("escribir_atomico", b, { headers: { path: encodeURIComponent(path) } }),
  };
}

// Handles guardados como datos (IndexedDB no clona métodos) -> objetos vivos. Recorre arrays y objetos hasta 2 niveles.
export function revivir<T>(v: T, prof = 0): T {
  if (!v || typeof v !== "object" || prof > 2) return v;
  const o = v as any;
  if (o.__tauri === "file") return new ArchivoNativo(o.path) as T;
  if (o.__tauri === "dir") return new CarpetaNativa(o.path) as T;
  if (Array.isArray(o)) return o.map((x) => revivir(x, prof + 1)) as T;
  if (Object.getPrototypeOf(o) !== Object.prototype) return v; // handles del navegador, Blob, etc.: tal cual
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, revivir(x, prof + 1)])) as T;
}

type Tipos = { description?: string; accept?: Record<string, string[]> }[];
const filtros = (types?: Tipos) => (types ?? []).map((t) => ({ name: t.description ?? "", extensions: Object.values(t.accept ?? {}).flat().map((e) => e.replace(/^\./, "")) }));
const inicio = (startIn: unknown) => (startIn && typeof startIn === "object" && "path" in startIn ? String((startIn as any).path) : undefined);

export function instalarArchivosNativos() {
  const w = window as any;
  w.showOpenFilePicker = async (o?: { types?: Tipos; startIn?: unknown }) => {
    const p = await open({ multiple: false, directory: false, filters: filtros(o?.types), defaultPath: inicio(o?.startIn) });
    if (!p || Array.isArray(p)) throw abortar();
    return [new ArchivoNativo(p)];
  };
  w.showSaveFilePicker = async (o?: { types?: Tipos; suggestedName?: string; startIn?: unknown }) => {
    const dir = inicio(o?.startIn);
    const p = await save({ filters: filtros(o?.types), defaultPath: dir && o?.suggestedName ? unir(dir, o.suggestedName) : o?.suggestedName });
    if (!p) throw abortar();
    return new ArchivoNativo(p);
  };
  w.showDirectoryPicker = async (o?: { startIn?: unknown }) => {
    // recursive: la carpeta elegida y todo lo que haya dentro quedan permitidos (crear la subcarpeta del proyecto, su .shks…).
    const p = await open({ directory: true, multiple: false, recursive: true, defaultPath: inicio(o?.startIn) });
    if (!p || Array.isArray(p)) throw abortar();
    return new CarpetaNativa(p);
  };
}
