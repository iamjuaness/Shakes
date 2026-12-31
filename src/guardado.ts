// Guardado en archivo: escrituras en serie, sin pisar cambios hechos fuera (otro equipo, la nube) y copias diarias
// en otra carpeta. El archivo es formato 3 y no lleva las versiones: van a un almacén aparte (D3). Test: node src/guardado.test.ts
import { guardarVersiones, resumen, serializar, versionPrevia, type Almacen } from "./core/format/archivo.ts";
import { safeName } from "./newProject.ts";
import { anotar } from "./diagnostico.ts";
import type { Project, Version } from "./tree.ts";
import { desempaquetar, empaquetar } from "./core/format/historial.ts";
import { sanearVersiones } from "./core/format/migrar.ts";

// Cómo quedó el archivo la última vez: fecha (si el sistema la da) y resumen SHA-256 de su contenido.
// Misma fecha: no cambió. Otra fecha, o ninguna: decide el contenido (la nube y los antivirus cambian la fecha sin tocar el texto).
// `sigue`: the content that a write in progress puts there. If the app closes before it saves the new mark, that content is not a change from outside.
export interface Marca { m?: number; h?: string; sigue?: string }
const DESCONOCIDA: Marca = { m: -1, h: "" }; // no file is equal to it: the user decides
const noExiste = (e: any) => e?.name === "NotFoundError";
const fecha = async (h: any): Promise<number | undefined> => (await h.getFile()).lastModified;
async function marcaDe(h: any): Promise<Marca> { const f = await h.getFile(); return { m: f.lastModified, h: await resumen(await f.text()) }; }
async function cambio(h: any, visto: Marca): Promise<boolean> {
  const f = await h.getFile();
  if (visto.m !== undefined && f.lastModified === visto.m) return false;
  if (visto.h === undefined && !visto.sigue) return visto.m !== undefined && f.lastModified !== undefined; // marca antigua, sin contenido: basta la fecha
  const ahora = await resumen(await f.text());
  return ahora !== visto.h && ahora !== visto.sigue;
}

async function escribir(h: any, texto: string) {
  const f = await h.createWritable();
  await f.write(texto);
  await f.close();
}

export type Guardador = ReturnType<typeof guardador>;
// `previo`: la marca del archivo la última vez que Shakes lo leyó o escribió (de otra sesión). Sin ella se toma la actual:
// por eso hay que crear el guardador al abrir el archivo, no al primer guardado. `alMarcar` recibe cada marca nueva.
// `revs`: almacén de versiones (sin él, no se guardan).
// `respaldar` gets the text of a file of an older format before the first write. If it fails, the file does not change.
export function guardador(h: any, previo?: Marca | Promise<Marca | undefined>, alMarcar: (m: Marca) => unknown = () => {}, revs?: Almacen, respaldar?: (texto: string) => Promise<void>) {
  let respaldado = !respaldar;
  let visto: Marca | undefined;
  let revision = 0;
  let versiones: Project["versions"] | undefined; // las últimas que se escribieron en el almacén
  let cola: Promise<unknown> = Promise.resolve(previo)
    .then(async (v) => { visto = v; if (!v) alMarcar(visto = await marcaDe(h)); })
    .catch((e) => { anotar("archivo.marca", e); if (!noExiste(e)) visto = DESCONOCIDA; });
  return {
    h,
    // false: el archivo cambió fuera de Shakes y no se ha escrito (salvo `forzar`).
    guardar(p: Project, forzar = false): Promise<boolean> {
      const r = cola.then(async () => {
        // Borrado: se escribe otra vez. Any other failure (the cloud, the antivirus) is an error: the file can have changes that nobody read.
        if (!forzar && visto && (await cambio(h, visto).catch((e) => { if (!noExiste(e)) throw e; return false; }))) return false;
        revision = Math.max(revision, p.file?.revision ?? 0) + 1;
        // Primero las versiones. If the store fails (no space), they go in the file with the text, and the next save tries the store again.
        let dentro = !revs;
        if (revs && p.file && p.versions !== versiones) {
          try { await guardarVersiones(revs, p.file.projectId, p.versions); versiones = p.versions; } catch (e) { anotar("guardar.versiones", e); dentro = true; }
        }
        if (!respaldado) {
          const original = await h.getFile().then((f: File) => f.text()).catch((e: unknown) => { if (!noExiste(e)) throw e; return ""; }); // a file that is not there has nothing to keep
          if (original.trim() && versionPrevia(original)) await respaldar!(original);
          respaldado = true;
        }
        const texto = await serializar(p, revision, dentro), sigue = await resumen(texto);
        await alMarcar((visto = { ...visto, sigue }));
        await escribir(h, texto);
        visto = { m: await fecha(h).catch(() => undefined), h: sigue };
        void alMarcar(visto);
        return true;
      });
      cola = r.catch(() => {});
      return r;
    },
  };
}

// ---------- Copias diarias ----------
// Una por día en la carpeta de copias (la del mismo día se actualiza). Lleva el historial dentro.
// `marca`: dos proyectos con el mismo título no comparten copia; el segundo lleva el principio de su identificador.
export const nombreCopia = (titulo: string, dia: string, marca = "") => `${safeName(titulo) || "Shakes"}${marca && " " + marca} ${dia}.shks`;
const proyectoDe = (texto: string | null) => texto?.slice(0, 2000).match(/"projectId":"([^"]+)"/)?.[1]; // va en la cabecera del archivo
// null: no existe. "": existe y no se puede leer, así que no es de nadie conocido.
const leerDe = async (dir: any, nombre: string): Promise<string | null> => { try { return await (await (await dir.getFileHandle(nombre)).getFile()).text(); } catch (e: any) { return e?.name === "NotFoundError" ? null : ""; } };
export async function copiaEn(dir: any, p: Project, dia: string): Promise<void> {
  const id = p.file!.projectId, hay = await leerDe(dir, nombreCopia(p.book.title, dia));
  const nombre = nombreCopia(p.book.title, dia, hay === null || proyectoDe(hay) === id ? "" : id.slice(0, 8));
  await escribir(await dir.getFileHandle(nombre, { create: true }), await serializar(p, (p.file?.revision ?? 0) + 1, true));
}

// Los archivos de la carpeta con el nombre exacto de una copia de `titulo`, de la más nueva a la más vieja.
async function copiasDe(dir: any, titulo: string): Promise<{ nombre: string; dia: string }[]> {
  const base = (safeName(titulo) || "Shakes").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), re = new RegExp(`^${base}(?: [0-9a-f]{8})? (\\d{4}-\\d{2}-\\d{2})\\.shks$`), out: { nombre: string; dia: string }[] = [];
  for await (const e of dir.values()) { const m = e.kind === "file" && e.name.match(re); if (m) out.push({ nombre: e.name, dia: m[1] }); }
  return out.sort((a, b) => b.dia.localeCompare(a.dia));
}
// La copia más nueva de este proyecto que se puede leer.
export async function ultimaCopia(dir: any, titulo: string, id: string | undefined): Promise<{ nombre: string; texto: string } | null> {
  for (const c of await copiasDe(dir, titulo)) { const texto = await leerDe(dir, c.nombre); if (texto && (!id || proyectoDe(texto) === id)) return { nombre: c.nombre, texto }; }
  return null;
}

// De `dias` (de más nuevo a más viejo), los que sobran: se guardan los últimos 30 días y el último de cada mes anterior.
const antigua = (dia: string, hoy: string) => (Date.parse(hoy) - Date.parse(dia)) / 86_400_000 >= 30;
export function sobran(dias: string[], hoy: string): string[] {
  const meses = new Set<string>();
  return dias.filter((d) => {
    if (!antigua(d, hoy)) return false;
    const mes = d.slice(0, 7), primero = !meses.has(mes);
    meses.add(mes);
    return !primero;
  });
}
// Precaución: borra archivos. Solo los que tienen el nombre exacto de una copia y dentro el identificador de este proyecto.
export async function podarCopias(dir: any, p: Project, hoy: string): Promise<number> {
  const mias: { nombre: string; dia: string }[] = [];
  for (const c of await copiasDe(dir, p.book.title)) if (antigua(c.dia, hoy) && proyectoDe(await leerDe(dir, c.nombre)) === p.file!.projectId) mias.push(c);
  const fuera = new Set(sobran(mias.map((c) => c.dia), hoy));
  for (const c of mias) if (fuera.has(c.dia)) await dir.removeEntry(c.nombre);
  return fuera.size;
}

// ---------- Historial junto al archivo (escritorio) ----------
// `archivo` es el de historialDe (tauriFs). Va comprimido y dice de qué proyecto es: el de otro no se mezcla.
export interface ArchivoHistorial { leer(): Promise<Uint8Array | null>; escribir(b: Uint8Array): Promise<unknown> }
// Lanza si está pero no se puede leer: quien llama no debe escribir encima.
export async function leerHistorial(archivo: ArchivoHistorial, id: string): Promise<Version[]> {
  const b = await archivo.leer();
  if (!b) return [];
  const { gunzipSync, strFromU8 } = await import("fflate");
  const x = JSON.parse(strFromU8(gunzipSync(b)));
  return x.projectId === id ? sanearVersiones(desempaquetar(x), () => crypto.randomUUID()) : [];
}
export async function escribirHistorial(archivo: ArchivoHistorial, id: string, versiones: Version[]): Promise<void> {
  const { gzipSync, strToU8 } = await import("fflate");
  await archivo.escribir(gzipSync(strToU8(JSON.stringify({ projectId: id, ...empaquetar(versiones) }))));
}

// Espera antes de autoguardar: `debounce` ms tras el último cambio, pero nunca más de `tope` ms desde el primero sin guardar.
export const esperaAutoguardado = (primero: number, ahora: number, debounce = 600, tope = 3000) => Math.max(0, Math.min(debounce, primero + tope - ahora));
