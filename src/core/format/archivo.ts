// Leer y escribir el texto de un archivo de proyecto (.shks) en el formato 2.x. No toca el disco: recibe y devuelve texto.
// Las versiones no van en el archivo (D3): se guardan en un almacén por `projectId`. Test: node src/core/format/archivo.test.ts
import type { Project } from "../../tree.ts";
import { fail, ok, type Result } from "../result.ts";
import { aArchivo, aProyecto, migrar, type ErrorFormato } from "./migrar.ts";

// Almacén clave-valor (IndexedDB en la app). Las versiones de un proyecto van en la clave `rev:<projectId>`.
export interface Almacen { get(k: string): Promise<any>; set(k: string, v: unknown): Promise<void> }
export const claveVersiones = (id: string) => `rev:${id}`;

declare const __APP_VERSION__: string | undefined; // lo define vite.config.ts; en las pruebas de Node no existe
export const APP_VERSION = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";

// era1x: el archivo estaba en formato 1.x; quien lo abre debe guardar una copia del original antes de reescribirlo.
export async function leerProyecto(texto: string, revs?: Almacen): Promise<Result<{ project: Project; era1x: boolean }, ErrorFormato>> {
  let raw: any;
  try { raw = JSON.parse(texto); } catch { return fail({ code: "NOT_PROJECT", message: "El archivo no es JSON válido." }); }
  const r = migrar(raw, { appVersion: APP_VERSION, now: new Date().toISOString(), newId: () => crypto.randomUUID() });
  if (!r.ok) return r;
  const { file, versions } = r.value;
  const era1x = raw?.format === undefined;
  // Un archivo con `versions` dentro (copia diaria o descarga) es autocontenido y gana al almacén.
  const dentro = !era1x && Array.isArray(raw.versions) ? raw.versions : undefined;
  const vs = era1x ? versions : dentro ?? (await revs?.get(claveVersiones(file.projectId))) ?? [];
  return ok({ project: aProyecto(file, vs), era1x });
}

// `revision`: la que se escribe. `conVersiones`: copias y descargas llevan el historial dentro; el archivo de trabajo no.
export function serializar(p: Project, revision: number, conVersiones = false): string {
  const f = aArchivo(p, revision, { appVersion: APP_VERSION, now: new Date().toISOString() });
  return JSON.stringify(conVersiones ? { ...f, versions: p.versions } : f);
}
