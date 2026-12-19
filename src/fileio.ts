// Entrada/salida de archivos de proyecto (.shks) con File System Access API y respaldo por <input>/descarga.
// Un solo sitio para abrir, leer y escribir: lo usan App y Welcome.
import type { Project } from "./tree";
import { leerProyecto, serializar } from "./core/format/archivo";
import { almacenIdb, idbSet } from "./store";
import { carpetaDe } from "./tauriFs";
import { getProjectsDir } from "./settings";
import { safeName } from "./newProject";

const w = window as any;
export const OPEN_TYPES = [{ description: "Proyecto Shakes", accept: { "application/json": [".shks", ".shakes"] } }]; // .shakes: extensión antigua, aún se abre
export const SAVE_TYPES = [{ description: "Proyecto Shakes", accept: { "application/json": [".shks"] } }];
export const canPick = () => !!w.showOpenFilePicker;
export const canSavePick = () => !!w.showSaveFilePicker;
export const canPickDir = () => !!w.showDirectoryPicker;

// Con selector (Chrome, Edge, escritorio) se elige dónde guardar; si no, descarga a la carpeta del navegador.
// Devuelve el nombre con el que se guardó, o null si se canceló.
export async function saveBlob(name: string, blob: Blob): Promise<string | null> {
  if (canSavePick()) {
    try {
      const h = await w.showSaveFilePicker({ suggestedName: name });
      const f = await h.createWritable();
      await f.write(blob);
      await f.close();
      return h.name;
    } catch (e) { if (isAbort(e)) return null; throw e; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000); // revocar al momento cancela la descarga en Firefox y Safari
  return name;
}

export const isAbort = (e: any) => e?.name === "AbortError";
// Lee un proyecto de cualquier formato. Lanza si el archivo no es un proyecto: nunca lo sustituye por uno vacío.
// Si estaba en formato 1.x, antes de devolverlo se guarda una copia del original (en IndexedDB y, si se sabe dónde está, junto al archivo).
export async function readProject(file: File, h?: any): Promise<Project> {
  const texto = await file.text();
  const r = await leerProyecto(texto, almacenIdb);
  if (!r.ok) throw new Error(r.error.message);
  if (r.value.era1x) await respaldar1x(texto, r.value.project.file!.projectId, h);
  return r.value.project;
}
export const readHandle = async (h: any): Promise<Project> => readProject(await h.getFile(), h);

async function respaldar1x(texto: string, id: string, h?: any) {
  let hecho = false;
  try { await idbSet("bak:" + id, texto); hecho = true; } catch { /* se intenta junto al archivo */ }
  try {
    const dir = carpetaDe(h);
    if (dir) { const f = await (await dir.getFileHandle(h.name + ".1.x.bak", { create: true })).createWritable(); await f.write(texto); await f.close(); hecho = true; }
  } catch { /* sin permiso en esa carpeta */ }
  if (!hecho) throw new Error("No se pudo guardar la copia previa a la migración. El archivo no se ha abierto.");
}

// Guardar como… con selector; sin File System Access API descarga el .shks y devuelve handle null.
export async function saveProjectAs(project: Project, titulo: string): Promise<{ handle: any | null } | null> {
  const suggested = safeName(titulo) || "Shakes"; // un título con «:» o «?» no es un nombre de archivo válido
  if (!canSavePick()) { await saveBlob(`${suggested}.shks`, new Blob([serializar(project, (project.file?.revision ?? 0) + 1, true)], { type: "application/json" })); return { handle: null }; }
  const startIn = (await getProjectsDir()) ?? "documents"; // la carpeta de proyectos de Ajustes, si hay
  try { return { handle: await w.showSaveFilePicker({ types: SAVE_TYPES, suggestedName: `${suggested}.shks`, startIn }) }; }
  catch (e) { if (isAbort(e)) return null; throw e; }
}

export interface Opened { project: Project; handle: any | null; name: string }

// Abrir…: null si se cancela; lanza si el archivo no es válido.
export async function pickProject(): Promise<Opened | null> {
  if (canPick()) {
    try {
      const [h] = await w.showOpenFilePicker({ types: OPEN_TYPES });
      return { project: await readHandle(h), handle: h, name: h.name };
    } catch (e) { if (isAbort(e)) return null; throw e; }
  }
  return new Promise((res, rej) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".shks,.shakes,.json";
    input.oncancel = () => res(null);
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return res(null);
      try { res({ project: await readProject(f), handle: null, name: f.name }); } catch (e) { rej(e); }
    };
    input.click();
  });
}
