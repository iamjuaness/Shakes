// Leer y escribir el texto de un archivo de proyecto (.shks) en el formato 3. No toca el disco: recibe y devuelve texto.
// Las versiones no van en el archivo (D3): se guardan en un almacén por `projectId`. Test: node src/core/format/archivo.test.ts
import { t } from "../../i18n.ts";
import type { Project, Version } from "../../tree.ts";
import { fail, ok, type Result } from "../result.ts";
import { desempaquetar, empaquetar } from "./historial.ts";
import { SCHEMA_VERSION, aArchivo, aProyecto, migrar, sanearVersiones, type ErrorFormato } from "./migrar.ts";

// Almacén clave-valor (IndexedDB en la app). Las versiones de un proyecto van en la clave `rev:<projectId>`.
export interface Almacen { get(k: string): Promise<any>; set(k: string, v: unknown): Promise<void> }
export const claveVersiones = (id: string) => `rev:${id}`;
export const leerVersiones = async (a: Almacen, id: string): Promise<Version[]> => sanearVersiones(desempaquetar(await a.get(claveVersiones(id))), () => crypto.randomUUID());
// A history that Shakes cannot read does not stop the project (it is damaged, or a newer Shakes wrote it). It goes as it is to «Copias apartadas».
export async function abrirVersiones(a: Almacen, id: string): Promise<{ versions: Version[]; apartado: boolean }> {
  try { return { versions: await leerVersiones(a, id), apartado: false }; }
  catch {
    const raw = await a.get(claveVersiones(id)); // if the store itself fails, this fails again: nothing is lost
    const clave = (ms: number) => `rescate:${new Date(ms).toISOString()}`;
    let ms = Date.now();
    while ((await a.get(clave(ms))) !== undefined) ms++; // never on top of another copy
    await a.set(clave(ms), raw);
    await a.set(claveVersiones(id), null);
    return { versions: [], apartado: true };
  }
}
// The app shows this notice one time and takes it out of `ext`.
export const conAviso = (ext: Project["ext"]) => ({ ...ext, migracion: { ...ext?.migracion, historial: true } });
export const guardarVersiones = (a: Almacen, id: string, versiones: Version[]) => a.set(claveVersiones(id), empaquetar(versiones));

export const resumen = async (texto: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)))].map((b) => b.toString(16).padStart(2, "0")).join("");

declare const __APP_VERSION__: string | undefined; // lo define vite.config.ts; en las pruebas de Node no existe
export const APP_VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";

// The format of the text of a file, if it is older than this one: «1.x» or «2.x». Who writes over that file must first keep a copy of it.
// The number is at the start of the file. A file 1.x does not have it.
export type Previa = "1.x" | "2.x";
export function versionPrevia(texto: string): Previa | null {
  const n = texto.slice(0, 2000).match(/"schemaVersion"\s*:\s*(\d+)/)?.[1];
  return !n ? "1.x" : Number(n) < SCHEMA_VERSION ? "2.x" : null;
}

// previa: el archivo estaba en un formato anterior; quien lo abre debe guardar una copia del original antes de reescribirlo.
// alterado: el libro no coincide con su `suma` (SEG-09): lo cambió otro programa o se dañó. Sin `suma` no se sabe y se abre igual.
export async function leerProyecto(texto: string, revs?: Almacen): Promise<Result<{ project: Project; previa: Previa | null; alterado: boolean }, ErrorFormato>> {
  let raw: any;
  try { raw = JSON.parse(texto); } catch { return fail({ code: "NOT_PROJECT", message: t("arc.json") }); }
  const r = migrar(raw, { appVersion: APP_VERSION, now: new Date().toISOString(), newId: () => crypto.randomUUID() });
  if (!r.ok) return r;
  const { file, versions } = r.value;
  const era1x = raw?.format === undefined;
  // Un archivo con `versions` dentro (copia diaria o descarga) es autocontenido y gana al almacén.
  const dentro = !era1x && Array.isArray(raw.versions) ? raw.versions : undefined;
  const propias = !era1x && !dentro && revs ? await abrirVersiones(revs, file.projectId) : null;
  const vs = era1x ? versions : dentro ? sanearVersiones(dentro, () => crypto.randomUUID()) : propias?.versions ?? [];
  if (propias?.apartado) file.ext = conAviso(file.ext);
  const alterado = typeof raw?.suma === "string" && raw.suma !== (await resumen(JSON.stringify(raw.book)));
  return ok({ project: aProyecto(file, vs), previa: era1x ? "1.x" : raw.schemaVersion < SCHEMA_VERSION ? "2.x" : null, alterado });
}

// `revision`: la que se escribe. `conVersiones`: copias y descargas llevan el historial dentro; el archivo de trabajo no.
// `suma`: SHA-256 del libro tal como queda escrito. El libro se convierte a texto una sola vez.
export async function serializar(p: Project, revision: number, conVersiones = false): Promise<string> {
  const { format, schemaVersion, appVersion, projectId, revision: rev, savedAt, book, ...resto } = aArchivo(p, revision, { appVersion: APP_VERSION, now: new Date().toISOString() });
  const libro = JSON.stringify(book), suma = await resumen(libro);
  const cabeza = JSON.stringify({ format, schemaVersion, appVersion, projectId, revision: rev, savedAt, suma });
  return `${cabeza.slice(0, -1)},"book":${libro},${JSON.stringify(conVersiones ? { ...resto, versions: p.versions } : resto).slice(1)}`;
}
