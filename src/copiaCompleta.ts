// Copia completa (SEG-11): un .zip con todo lo de un proyecto, para llevarlo a otro equipo. Test: node src/copiaCompleta.test.ts
// shortcut: solo proyecto, historial y diccionario; añadir los adjuntos cuando exista INV-03.
import { leerProyecto, serializar } from "./core/format/archivo.ts";
import { desempaquetar, empaquetar } from "./core/format/historial.ts";
import { esObjeto, sanearVersiones } from "./core/format/migrar.ts";
import type { Project } from "./tree.ts";

const PROYECTO = "proyecto.shks", HISTORIAL = "historial.json", DICCIONARIO = "diccionario.json";
const TOPE = 500 * 1024 * 1024; // un .zip pequeño puede ocupar al abrirse mucha más memoria de la que hay
export type Diccionario = Record<string, string[]>; // palabras propias por idioma

export async function crearCopiaCompleta(p: Project, diccionario: Diccionario): Promise<Uint8Array> {
  const { strToU8, zipSync } = await import("fflate");
  return zipSync({
    [PROYECTO]: strToU8(await serializar(p, (p.file?.revision ?? 0) + 1)),
    [HISTORIAL]: strToU8(JSON.stringify(empaquetar(p.versions))),
    [DICCIONARIO]: strToU8(JSON.stringify(diccionario)),
  });
}

// Lanza si el .zip no es una copia de Shakes. Sin historial o diccionario se abre igual.
export async function leerCopiaCompleta(bytes: Uint8Array): Promise<{ project: Project; diccionario: Diccionario }> {
  const { strFromU8, unzipSync } = await import("fflate");
  const x = unzipSync(bytes, { filter: (f) => [PROYECTO, HISTORIAL, DICCIONARIO].includes(f.name) && f.originalSize < TOPE });
  if (!x[PROYECTO]) throw new Error("El .zip no es una copia completa de Shakes.");
  const r = await leerProyecto(strFromU8(x[PROYECTO]));
  if (!r.ok) throw new Error(r.error.message);
  const json = (n: string): any => (x[n] ? JSON.parse(strFromU8(x[n])) : null);
  const d = json(DICCIONARIO);
  return {
    project: { ...r.value.project, versions: sanearVersiones(desempaquetar(json(HISTORIAL)), () => crypto.randomUUID()) },
    diccionario: Object.fromEntries(Object.entries(esObjeto(d) ? d : {}).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.filter((w: unknown) => typeof w === "string")])),
  };
}
