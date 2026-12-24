// Entrada/salida de archivos de proyecto (.shks) con File System Access API y respaldo por <input>/descarga.
// Un solo sitio para abrir, leer y escribir: lo usan App y Welcome.
import type { Project } from "./tree";
import { leerProyecto, serializar, versionPrevia } from "./core/format/archivo";
import { almacenIdb, idbGet, idbSet } from "./store";
import { carpetaDe } from "./tauriFs";
import { getBackupDir, getProjectsDir } from "./settings";
import { rescatar } from "./core/format/rescate";
import { leerCopiaCompleta } from "./copiaCompleta";
import { guardarAdjuntos } from "./investigacion/adjuntos";
import { ultimaCopia } from "./guardado";
import { sumarDiccionario } from "./diccionario";
import { choose } from "./dialog";
import { t } from "./i18n";
import { safeName } from "./newProject";
import { anotar } from "./diagnostico";

const w = window as any;
export const OPEN_TYPES = [{ description: "Proyecto Shakes", accept: { "application/json": [".shks", ".shakes"], "application/zip": [".zip"] } }]; // .shakes: extensión antigua, aún se abre; .zip: copia completa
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
// Si estaba en un formato anterior, antes de devolverlo se guarda una copia del original (en IndexedDB y, si se sabe dónde está, junto al archivo).
export async function readProject(file: File, h?: any): Promise<Project> {
  const texto = await file.text();
  const r = await leerProyecto(texto, almacenIdb);
  if (!r.ok) throw new Error(r.error.message);
  await respaldar(texto, r.value.project.file!.projectId, h);
  return r.value.project;
}
export const readHandle = async (h: any): Promise<Project> => readProject(await h.getFile(), h);

// Keeps the original text of a file 1.x or 2.x before Shakes writes over it: `<name>.2.x.bak` next to it, and `bak:<id>` in this computer.
// A project that was 1.x and then 2.x keeps the two copies. It fails if no copy can be made: then the file must not change.
export async function respaldar(texto: string, id: string, h?: any): Promise<void> {
  const previa = versionPrevia(texto);
  if (!previa) return;
  let hecho = false;
  try {
    const otra = await idbGet<any>("bak:" + id), suya = typeof otra === "string" ? otra : otra?.texto;
    await idbSet("bak:" + id + (typeof suya === "string" && versionPrevia(suya) !== previa ? ":" + previa : ""), { at: new Date().toISOString(), texto });
    hecho = true;
  } catch (e) { anotar("respaldo.navegador", e); /* se intenta junto al archivo */ }
  try {
    const dir = carpetaDe(h);
    if (dir) { const f = await (await dir.getFileHandle(`${h.name}.${previa}.bak`, { create: true })).createWritable(); await f.write(texto); await f.close(); hecho = true; }
  } catch (e) { anotar("respaldo.carpeta", e); /* sin permiso en esa carpeta */ }
  if (!hecho) throw new Error(t("arc.previa"));
}

// Guardar como… con selector; sin File System Access API descarga el .shks y devuelve handle null.
export async function saveProjectAs(project: Project, titulo: string): Promise<{ handle: any | null } | null> {
  const suggested = safeName(titulo) || "Shakes"; // un título con «:» o «?» no es un nombre de archivo válido
  if (!canSavePick()) { await saveBlob(`${suggested}.shks`, new Blob([await serializar(project, (project.file?.revision ?? 0) + 1, true)], { type: "application/json" })); return { handle: null }; }
  const startIn = (await getProjectsDir()) ?? "documents"; // la carpeta de proyectos de Ajustes, si hay
  try { return { handle: await w.showSaveFilePicker({ types: SAVE_TYPES, suggestedName: `${suggested}.shks`, startIn }) }; }
  catch (e) { if (isAbort(e)) return null; throw e; }
}

export interface Opened { project: Project; handle: any | null; name: string }

// Abre lo que el usuario eligió. Si está dañado o lo cambió otro programa (SEG-09), pregunta qué hacer con lo que se puede recuperar.
// Lo rescatado y las copias se abren sin archivo: nunca se escribe sobre el dañado. null: prefiere no abrirlo.
export async function abrirArchivo(file: File, h: any | null): Promise<Opened | null> {
  const name = file.name;
  if (/\.zip$/i.test(name)) {
    const { project, diccionario, adjuntos } = await leerCopiaCompleta(new Uint8Array(await file.arrayBuffer()));
    await sumarDiccionario(diccionario);
    await guardarAdjuntos(project.file!.projectId, adjuntos).catch((e) => anotar("adjuntos.guardar", e)); // the book opens without them
    return { project, handle: null, name };
  }
  const texto = await file.text(), r = await leerProyecto(texto, almacenIdb);
  if (r.ok && !r.value.alterado) {
    await respaldar(texto, r.value.project.file!.projectId, h);
    return { project: r.value.project, handle: h, name };
  }
  if (!r.ok && r.error.code === "TOO_NEW") throw new Error(r.error.message);
  const rescate = r.ok ? null : rescatar(texto), hallado = r.ok ? r.value.project : rescate?.project;
  const opciones: [string, Opened][] = [];
  if (r.ok) opciones.push([t("dan.abrir"), { project: r.value.project, handle: h, name }]);
  if (rescate) opciones.push([t("dan.rescatar", { n: rescate.capitulos, p: rescate.palabras }), { project: rescate.project, handle: null, name }]);
  const copia = hallado && (await copiaDe(hallado.book.title, texto.slice(0, 2000).match(/"projectId":"([^"]+)"/)?.[1]).catch((e) => anotar("abrir.copia", e)));
  if (copia) opciones.push([t("dan.copia", { n: copia.name }), copia]);
  if (!r.ok && !opciones.length) throw new Error(r.error.message);
  const i = await choose(t(r.ok ? "dan.alterado" : "dan.ilegible", { n: name }), opciones.map((o) => o[0]));
  return i === null ? null : opciones[i][1];
}
async function copiaDe(titulo: string, id?: string): Promise<Opened | null> {
  const dir = await getBackupDir();
  if (!dir || (await dir.queryPermission({ mode: "readwrite" })) !== "granted") return null;
  const c = await ultimaCopia(dir, titulo, id), r = c && (await leerProyecto(c.texto));
  return r?.ok ? { project: r.value.project, handle: null, name: c!.nombre } : null;
}

// Abrir…: null si se cancela o no se quiere abrir uno dañado; lanza si el archivo no es válido.
export async function pickProject(): Promise<Opened | null> {
  if (canPick()) {
    try {
      const [h] = await w.showOpenFilePicker({ types: OPEN_TYPES });
      return await abrirArchivo(await h.getFile(), h);
    } catch (e) { if (isAbort(e)) return null; throw e; }
  }
  return new Promise((res, rej) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".shks,.shakes,.json,.zip";
    input.oncancel = () => res(null);
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return res(null);
      try { res(await abrirArchivo(f, null)); } catch (e) { rej(e); }
    };
    input.click();
  });
}
