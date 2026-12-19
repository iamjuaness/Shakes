// Guardado en archivo: escrituras en serie, sin pisar cambios hechos fuera (otro equipo, la nube) y copias diarias
// en otra carpeta. El archivo es formato 2.x y no lleva las versiones: van a un almacén aparte (D3). Test: node src/guardado.test.ts
import { claveVersiones, serializar, type Almacen } from "./core/format/archivo.ts";
import { safeName } from "./newProject.ts";
import type { Project } from "./tree.ts";

// Fecha de modificación del archivo. undefined: el sistema no la da (no se puede detectar un cambio externo).
export const marca = async (h: any): Promise<number | undefined> => (await h.getFile()).lastModified;

async function escribir(h: any, texto: string) {
  const f = await h.createWritable();
  await f.write(texto);
  await f.close();
}

export type Guardador = ReturnType<typeof guardador>;
// `previo`: la fecha que tenía el archivo la última vez que Shakes lo escribió (de otra sesión). Sin ella se toma la
// actual. `anotar` recibe la nueva fecha tras cada escritura. `revs`: almacén de versiones (sin él, no se guardan).
export function guardador(h: any, previo?: number | Promise<number | undefined>, anotar: (m?: number) => void = () => {}, revs?: Almacen) {
  let visto: number | undefined;
  let revision = 0;
  let versiones: Project["versions"] | undefined; // las últimas que se escribieron en el almacén
  let cola: Promise<unknown> = Promise.resolve(previo)
    .then(async (v) => { visto = v ?? (await marca(h)); })
    .catch(() => {});
  return {
    h,
    // false: el archivo cambió fuera de Shakes y no se ha escrito (salvo `forzar`).
    guardar(p: Project, forzar = false): Promise<boolean> {
      const r = cola.then(async () => {
        const ahora = await marca(h).catch(() => undefined);
        if (!forzar && visto !== undefined && ahora !== undefined && ahora !== visto) return false;
        revision = Math.max(revision, p.file?.revision ?? 0) + 1;
        // Primero las versiones: si falla el almacén se lanza y el archivo no pierde las suyas.
        if (revs && p.file && p.versions !== versiones) { await revs.set(claveVersiones(p.file.projectId), p.versions); versiones = p.versions; }
        await escribir(h, serializar(p, revision, !revs));
        visto = await marca(h).catch(() => undefined);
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
