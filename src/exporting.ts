// Exportar el libro (o la saga) a Markdown, Word, EPUB, PDF, HTML, LaTeX o Fountain. export.ts se carga bajo demanda (fflate).
// El PDF se genera aquí (libros: src/maqueta; guiones: formato de industria), sin pasar por el diálogo de impresión.
// Los de PDF, Word y EPUB se hacen en un Worker (REN-07): la app sigue libre y se puede cancelar.
import { Node, obraFinal } from "./tree";
import { toMarkdown } from "./markdown";
import { saveBlob } from "./fileio";
import { ajustesDe, type Ajustes } from "./maqueta/ajustes";
import type { DatosExportar, Paso } from "./exportar";
import type { Compuesta } from "./publicacion";
import { exportarAparte } from "./useAnalisis";

// What the Worker needs for a PDF: it cannot read the fonts and the color profiles that the user loaded.
async function paraPdf(a: Ajustes): Promise<Pick<DatosExportar, "fuente" | "reserva" | "icc">> {
  const { archivosDe, perfilesIcc, reservaDe } = await import("./maqueta/cargar"), r = reservaDe(a);
  return { fuente: await archivosDe(a.fuente), reserva: r ? await archivosDe(r).catch(() => null) : null, icc: a.uso === "imprenta" && a.icc ? (await perfilesIcc())[a.icc] : undefined };
}

const MIME = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", epub: "application/epub+zip" };
export type ExportKind = "md" | "docx" | "epub" | "pdf" | "html" | "tex" | "fountain";

// `lang`: idioma de la obra; decide el papel de un guion (Carta en EE. UU., A4 en el resto). `maqueta`: ajustes del PDF. `al`: qué se está haciendo. `revisiones`: only for Word (REV-04).
// `antes`: the user sees the control of the pages of a PDF before the file is written (MAQ-11). false: there is no file.
// Devuelve el nombre del archivo guardado; null si se canceló.
export async function exportAs(kind: ExportKind, obra: Node, lang = "", maqueta?: Partial<Ajustes>, al: (p: Paso) => void = () => {}, signal?: AbortSignal, revisiones?: DatosExportar["revisiones"], antes?: (c: Compuesta) => Promise<boolean>): Promise<string | null> {
  if (kind === "pdf" || kind === "docx" || kind === "epub") {
    const hecho = await exportarAparte(kind, obra, lang, { maqueta, revisiones, ...(kind === "pdf" && obra.kind !== "script" ? await paraPdf(ajustesDe(maqueta)) : {}) }, al, signal).catch((e) => { if (signal?.aborted) return null; throw e; });
    if (!hecho || (hecho.compuesta && antes && !(await antes(hecho.compuesta)))) return null;
    return saveBlob(`${obra.title}.${kind}`, new Blob([hecho.datos as BlobPart], { type: MIME[kind] }));
  }
  const scope = obraFinal(obra);
  if (kind === "md") return saveBlob(`${scope.title}.md`, new Blob([toMarkdown(scope)], { type: "text/markdown" }));
  if (kind === "tex" || kind === "fountain") {
    const f = await import("./formatos");
    return saveBlob(`${scope.title}.${kind}`, new Blob([kind === "tex" ? f.toLatex(scope, lang || "es") : f.toFountain(scope)], { type: kind === "tex" ? "application/x-tex" : "text/plain" }));
  }
  return saveBlob(`${scope.title}.html`, new Blob([(await import("./export")).printHtml(scope, lang || "es")], { type: "text/html" }));
}
