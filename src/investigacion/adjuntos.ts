// The PDF of a source (INV-03). The project keeps only its id and its name: `adjunto` is «<id>/<name>». The PDF is in this computer, under the key
// `pdf:<projectId>:<id>`: the desktop keeps where the file is, and the browser keeps a copy. It goes in the complete copy, not in the .shks.
import { elegir } from "../comun/guardar";
import { confirmAsk } from "../dialog";
import { t } from "../i18n";
import { claveAdjuntos } from "../locales";
import { idbClaves, idbDel, idbGet, idbSet } from "../store";
import { enTauri } from "../tauriFs";
import type { Fuente } from "./fuentes";

const TIPO = [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }];
export const idAdjunto = (adjunto = "") => adjunto.match(/^[\w-]+(?=\/)/)?.[0] ?? "";
export const nombreAdjunto = (adjunto = "") => adjunto.slice(idAdjunto(adjunto).length + 1);
const clave = (projectId: string, id: string) => claveAdjuntos(projectId) + id;
const cancelado = (e: any) => { if (e?.name === "AbortError") return null; throw e; };

// The desktop gives a file with its path, and the browser gives the bytes. null: the user cancelled.
async function elegirPdf(): Promise<any | null> {
  if (enTauri()) return (window as any).showOpenFilePicker({ types: TIPO }).then(([h]: any[]) => h, cancelado);
  const f = await elegir(".pdf,application/pdf");
  if (f && !(await f.slice(0, 1024).text()).includes("%PDF")) throw new Error(t("pdf.malo", { n: f.name }));
  return f;
}
// The new `adjunto` of the source. The one before goes when the new one is safe.
export async function adjuntar(projectId: string, previo?: string): Promise<string | null> {
  const x = await elegirPdf();
  if (!x) return null;
  const id = crypto.randomUUID();
  await idbSet(clave(projectId, id), x);
  if (previo) await quitarAdjunto(projectId, previo);
  return `${id}/${x.name}`;
}
export const quitarAdjunto = (projectId: string, adjunto: string) => idbDel(clave(projectId, idAdjunto(adjunto)));

// Opens it in the viewer of the system or of the browser. `pagina`: «23–25» goes to 23.
// shortcut: the viewer of the system does not take the page, so the desktop says it in a message. Use a viewer inside the app if users ask for it.
export async function abrirAdjunto(projectId: string, adjunto: string, pagina: string | undefined, avisar: (m: string) => void): Promise<void> {
  const k = clave(projectId, idAdjunto(adjunto)), n = nombreAdjunto(adjunto), p = pagina?.match(/\d+/)?.[0];
  let x = await idbGet<any>(k);
  if (!x || (x.__tauri && !(await (await import("@tauri-apps/plugin-fs")).exists(x.path)))) {
    if (!(await confirmAsk(t("pdf.falta", { n })))) return;
    x = await elegirPdf();
    if (!x) return;
    await idbSet(k, x);
  }
  if (enTauri()) {
    // It came in a complete copy: it must be a file before another program can open it.
    if (!x.__tauri) {
      const h = await (window as any).showSaveFilePicker({ types: TIPO, suggestedName: n }).catch(cancelado);
      if (!h) return;
      const f = await h.createWritable();
      await f.write(x); await f.close();
      await idbSet(k, h);
      x = h;
    }
    await (await import("@tauri-apps/plugin-opener")).openPath(x.path);
    if (p) avisar(t("pdf.pagina", { p, n }));
    return;
  }
  const url = URL.createObjectURL(new Blob([x], { type: "application/pdf" }));
  if (!window.open(url + (p ? `#page=${p}` : ""), "_blank")) avisar(t("pdf.bloqueado"));
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// «Save as» makes another project: it gets its own PDFs, so what one of them deletes stays in the other.
export async function copiarAdjuntos(de: string, a: string): Promise<void> {
  const desde = claveAdjuntos(de);
  for (const k of await idbClaves()) if (k.startsWith(desde)) await idbSet(claveAdjuntos(a) + k.slice(desde.length), await idbGet(k));
}
// For the complete copy (SEG-11). `faltan`: the ones that are not in this computer.
export async function datosAdjuntos(projectId: string, fuentes: Fuente[]): Promise<{ datos: Record<string, Uint8Array>; faltan: string[] }> {
  const datos: Record<string, Uint8Array> = {}, faltan: string[] = [];
  for (const { adjunto } of fuentes) {
    const id = idAdjunto(adjunto);
    if (!id) continue;
    try { const x = await idbGet<any>(clave(projectId, id)); datos[id] = new Uint8Array(await (x.getFile ? await x.getFile() : x).arrayBuffer()); } catch { faltan.push(nombreAdjunto(adjunto)); }
  }
  return { datos, faltan };
}
// What this computer already has stays: it can be a file that the user moved.
export async function guardarAdjuntos(projectId: string, datos: Record<string, Uint8Array>): Promise<void> {
  const hay = new Set(await idbClaves());
  for (const [id, x] of Object.entries(datos)) if (!hay.has(clave(projectId, id))) await idbSet(clave(projectId, id), new Blob([x as BlobPart], { type: "application/pdf" }));
}
