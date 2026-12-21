// Guardado en archivo: escrituras en serie, sin pisar cambios hechos fuera (otro equipo, la nube) y copias diarias
// en otra carpeta. El archivo es formato 2.x y no lleva las versiones: van a un almacén aparte (D3). Test: node src/guardado.test.ts
import { claveVersiones, serializar, type Almacen } from "./core/format/archivo.ts";
import { safeName } from "./newProject.ts";
import type { Project } from "./tree.ts";

// Cómo quedó el archivo la última vez: fecha (si el sistema la da) y resumen SHA-256 de su contenido.
// Misma fecha: no cambió. Otra fecha, o ninguna: decide el contenido (la nube y los antivirus cambian la fecha sin tocar el texto).
export interface Marca { m?: number; h?: string }
const fecha = async (h: any): Promise<number | undefined> => (await h.getFile()).lastModified;
const resumen = async (texto: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function marcaDe(h: any): Promise<Marca> { const f = await h.getFile(); return { m: f.lastModified, h: await resumen(await f.text()) }; }
async function cambio(h: any, visto: Marca): Promise<boolean> {
  const f = await h.getFile();
  if (visto.m !== undefined && f.lastModified === visto.m) return false;
  if (visto.h === undefined) return visto.m !== undefined && f.lastModified !== undefined; // marca antigua, sin contenido: basta la fecha
  return (await resumen(await f.text())) !== visto.h;
}

async function escribir(h: any, texto: string) {
  const f = await h.createWritable();
  await f.write(texto);
  await f.close();
}

export type Guardador = ReturnType<typeof guardador>;
// `previo`: la marca del archivo la última vez que Shakes lo leyó o escribió (de otra sesión). Sin ella se toma la actual:
// por eso hay que crear el guardador al abrir el archivo, no al primer guardado. `anotar` recibe cada marca nueva.
// `revs`: almacén de versiones (sin él, no se guardan).
export function guardador(h: any, previo?: Marca | Promise<Marca | undefined>, anotar: (m: Marca) => void = () => {}, revs?: Almacen) {
  let visto: Marca | undefined;
  let revision = 0;
  let versiones: Project["versions"] | undefined; // las últimas que se escribieron en el almacén
  let cola: Promise<unknown> = Promise.resolve(previo)
    .then(async (v) => { visto = v; if (!v) anotar(visto = await marcaDe(h)); })
    .catch(() => {});
  return {
    h,
    // false: el archivo cambió fuera de Shakes y no se ha escrito (salvo `forzar`).
    guardar(p: Project, forzar = false): Promise<boolean> {
      const r = cola.then(async () => {
        if (!forzar && visto && (await cambio(h, visto).catch(() => false))) return false; // no se puede leer (borrado): se escribe
        revision = Math.max(revision, p.file?.revision ?? 0) + 1;
        // Primero las versiones: si falla el almacén se lanza y el archivo no pierde las suyas.
        if (revs && p.file && p.versions !== versiones) { await revs.set(claveVersiones(p.file.projectId), p.versions); versiones = p.versions; }
        const texto = serializar(p, revision, !revs);
        await escribir(h, texto);
        visto = { m: await fecha(h).catch(() => undefined), h: await resumen(texto) };
        anotar(visto);
        return true;
      });
      cola = r.catch(() => {});
      return r;
    },
  };
}

// Una copia por día en la carpeta de copias (la del mismo día se actualiza). Nunca se borra ninguna. Lleva el historial dentro.
export const nombreCopia = (titulo: string, dia: string) => `${safeName(titulo) || "Shakes"} ${dia}.shks`;
export async function copiaEn(dir: any, p: Project, dia: string): Promise<void> {
  await escribir(await dir.getFileHandle(nombreCopia(p.book.title, dia), { create: true }), serializar(p, (p.file?.revision ?? 0) + 1, true));
}

// Espera antes de autoguardar: `debounce` ms tras el último cambio, pero nunca más de `tope` ms desde el primero sin guardar.
export const esperaAutoguardado = (primero: number, ahora: number, debounce = 600, tope = 3000) => Math.max(0, Math.min(debounce, primero + tope - ahora));
