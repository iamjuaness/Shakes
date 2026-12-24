// Copia completa (SEG-11): un .zip con todo lo de un proyecto, para llevarlo a otro equipo. Test: node src/copiaCompleta.test.ts
// Con los PDF de las fuentes (INV-03): `adjuntos/<id>.pdf`.
// shortcut: the whole .zip is in memory. Write it in parts when a project has more than about 1 GB of PDFs.
import { leerProyecto, serializar } from "./core/format/archivo.ts";
import { desempaquetar, empaquetar } from "./core/format/historial.ts";
import { esObjeto, sanearVersiones } from "./core/format/migrar.ts";
import { t } from "./i18n.ts";
import { enZip } from "./limites.ts";
import type { Project } from "./tree.ts";

const PROYECTO = "proyecto.shks", HISTORIAL = "historial.json", DICCIONARIO = "diccionario.json", ADJUNTO = /^adjuntos\/([\w-]+)\.pdf$/;
const TOPE = 500 * 1024 * 1024; // un .zip pequeño puede ocupar al abrirse mucha más memoria de la que hay: esto es lo que puede crecer
export type Diccionario = Record<string, string[]>; // palabras propias por idioma

export async function crearCopiaCompleta(p: Project, diccionario: Diccionario, adjuntos: Record<string, Uint8Array> = {}): Promise<Uint8Array> {
  const { strToU8, zipSync } = await import("fflate");
  return zipSync({
    [PROYECTO]: strToU8(await serializar(p, (p.file?.revision ?? 0) + 1)),
    [HISTORIAL]: strToU8(JSON.stringify(empaquetar(p.versions))),
    [DICCIONARIO]: strToU8(JSON.stringify(diccionario)),
    ...Object.fromEntries(Object.entries(adjuntos).map(([id, x]) => [`adjuntos/${id}.pdf`, [x, { level: 0 }]])), // a PDF is already compressed
  });
}

// Lanza si el .zip no es una copia de Shakes. Sin historial o diccionario se abre igual.
export async function leerCopiaCompleta(bytes: Uint8Array): Promise<{ project: Project; diccionario: Diccionario; adjuntos: Record<string, Uint8Array> }> {
  const { strFromU8, unzipSync } = await import("fflate");
  // The PDFs do not grow, so a copy opens again with all that Shakes put in it. That is why it does not have the limits of 60 MB and 200 MB (PRI-02).
  const x = unzipSync(bytes, { filter: enZip((n) => [PROYECTO, HISTORIAL, DICCIONARIO].includes(n) || ADJUNTO.test(n), bytes.length + TOPE) });
  if (!x[PROYECTO]) throw new Error(t("arc.noCopia"));
  const r = await leerProyecto(strFromU8(x[PROYECTO]));
  if (!r.ok) throw new Error(r.error.message);
  const json = (n: string): any => (x[n] ? JSON.parse(strFromU8(x[n])) : null);
  const d = json(DICCIONARIO);
  return {
    adjuntos: Object.fromEntries(Object.entries(x).flatMap(([n, b]) => { const id = n.match(ADJUNTO)?.[1]; return id ? [[id, b]] : []; })),
    project: { ...r.value.project, versions: sanearVersiones(desempaquetar(json(HISTORIAL)), () => crypto.randomUUID()) },
    diccionario: Object.fromEntries(Object.entries(esObjeto(d) ? d : {}).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.filter((w: unknown) => typeof w === "string")])),
  };
}
