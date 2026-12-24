// All that Shakes keeps in this computer (PRI-01): one copy of all of it, and how to delete it. The files of the user (`.shks`, their history and
// the folder of the backups) are not here: the app never deletes them.
import { crearCopiaCompleta } from "./copiaCompleta";
import { anotar } from "./diagnostico";
import { leerDiccionario } from "./diccionario";
import { saveBlob } from "./fileio";
import { t } from "./i18n";
import { datosAdjuntos } from "./investigacion/adjuntos";
import { leerFuentes } from "./investigacion/fuentes";
import { safeName } from "./newProject";
import { idbClaves, idbGet, locales, vaciar } from "./store";

// Copias que la app apartó antes de tocar algo: un proyecto dañado (`rescate:<fecha>`) o el original de un archivo 1.x o 2.x (`bak:<id>`).
export interface Apartada { clave: string; titulo: string; at: string; texto: string }
export async function apartadas(): Promise<Apartada[]> {
  const out: Apartada[] = [];
  for (const clave of (await idbClaves()).filter((k) => /^(rescate|bak):/.test(k))) {
    const v = await idbGet<any>(clave), suelto = typeof v === "string"; // hasta la 2.1, `bak:` guardaba solo el texto
    const texto = suelto ? v : typeof v?.texto === "string" ? v.texto : JSON.stringify(v ?? null), at = clave.startsWith("rescate:") ? clave.slice(8) : suelto ? "" : String(v?.at ?? "");
    let titulo = "";
    try { titulo = JSON.parse(texto)?.book?.title ?? ""; } catch { /* dañado: se ofrece igual */ }
    out.push({ clave, titulo: String(titulo) || t("wl.untitled"), at, texto });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

// Projects in this computer, and how many of them have a text that is not in a file.
export async function recuento(): Promise<{ n: number; sin: number }> {
  const l = await locales.lista();
  return { n: l.length, sin: l.filter((x) => !x.archivo || x.pendiente).length };
}

// One .zip with the complete copy of each project (a .zip that Shakes opens) and the copies that were put apart. null: the user did not save it.
// A project that Shakes cannot read goes as it is stored. shortcut: all of it is in memory. Write it in parts if a user has more than about 1 GB.
export async function guardarTodo(): Promise<string | null> {
  const { strToU8, zipSync } = await import("fflate"), out: Record<string, [Uint8Array, { level: 0 | 6 }]> = {};
  const poner = (titulo: string, ext: string, datos: Uint8Array, level: 0 | 6 = 6) => {
    const base = safeName(titulo) || t("wl.untitled");
    let n = `${base}.${ext}`;
    for (let k = 2; Object.keys(out).some((x) => x.toLowerCase() === n.toLowerCase()); k++) n = `${base} ${k}.${ext}`;
    out[n] = [datos, { level }];
  };
  for (const { projectId, titulo } of await locales.lista()) {
    const p = await locales.leer(projectId).catch((e) => { anotar("datos.leer", e); return null; });
    if (p) poner(p.book.title, "zip", await crearCopiaCompleta(p, leerDiccionario(), (await datosAdjuntos(projectId, leerFuentes(p.ext))).datos), 0);
    else { const x = await locales.bruto(projectId); if (x !== undefined) poner(titulo, "json", strToU8(JSON.stringify(x))); }
  }
  for (const x of await apartadas()) poner(`${x.titulo} ${t("apa.nombre")}`, "shks", strToU8(x.texto));
  return saveBlob(`Shakes - ${t("pri.todo.nombre")}.zip`, new Blob([zipSync(out) as BlobPart], { type: "application/zip" }));
}

// Deletes it, and starts the app again. The web version goes back to the network: its files are also in the computer (src/web/sw.js).
// Other apps can live in the same web address: only what is of Shakes goes.
export async function borrarTodo(): Promise<void> {
  await vaciar();
  for (const almacen of [localStorage, sessionStorage]) for (const k of Object.keys(almacen)) if (k.startsWith("shakes")) almacen.removeItem(k);
  if ("caches" in window) for (const k of await caches.keys()) if (k.startsWith("shakes")) await caches.delete(k);
  await (await navigator.serviceWorker?.getRegistration())?.unregister();
  location.reload();
}
