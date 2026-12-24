// Makes the bytes of a PDF, a Word file or an EPUB, and checks them. It has no page: it runs in the Worker of `analisis.ts` (REN-07).
import { obraFinal, type Node } from "./tree.ts";
import { ajustesDe, type Ajustes } from "./maqueta/ajustes.ts";
import type { Estilo, Familia, Fuente } from "./maqueta/fuentes.ts";
import type { Compuesta } from "./publicacion.ts";
import type { OpcionesDocx } from "./word.ts";
import { validarDocx, validarEpub, validarPdf } from "./validar.ts";

export type Archivo = "pdf" | "docx" | "epub";
export type Paso = "componer" | "escribir" | "validar";
type Archivos = Record<Estilo, Uint8Array[]> | null; // the files of a font. null: Courier
// revisiones: Word gets the recorded changes and the comments (REV-04). reserva: the font for the characters that are missing. icc: the color profile.
export interface DatosExportar { maqueta?: Partial<Ajustes>; fuente?: Archivos; reserva?: Archivos; icc?: Uint8Array; revisiones?: OpcionesDocx["revisiones"] }
export interface Hecho { datos: Uint8Array; compuesta?: Compuesta } // compuesta: what the control needs to know about the pages of a PDF
export const papelDe = (lang: string) => (/^en(-US|-CA)?$|^es-US$/i.test(lang) ? "letter" : "A4"); // a script and a Word file use the paper of the country

// If the file does not pass the check, there is no file: the project does not change.
const exigir = (errores: string[], que: string) => { if (errores.length) throw new Error(`${que}: ${errores.slice(0, 3).join("; ")}`); };

async function pdf(obra: Node, lang: string, a: Ajustes, { fuente, reserva, icc }: DatosExportar, al: (p: Paso) => void): Promise<Hecho> {
  if (obra.kind === "script") return { datos: await (await import("./guion/pdf.ts")).guionPdf(obra, papelDe(lang), lang) };
  const [{ componer }, { maquetaPdf }, { cargarGuiones }, { COURIER, infoFuente, leerFuente, vestir }] = await Promise.all([import("./maqueta/componer.ts"), import("./maqueta/pdf.ts"), import("./maqueta/guiones.ts"), import("./maqueta/fuentes.ts")]);
  const leer = (x?: Archivos): Familia => (x ? vestir(Object.fromEntries(Object.entries(x).map(([e, archivos]) => [e, leerFuente(...archivos)])) as Record<Estilo, Fuente>, a) : COURIER);
  const cortar = await cargarGuiones(lang || "es"), m0 = obra.meta ?? {}, usadas = [fuente];
  let familia = leer(fuente), m = componer(obra, a, familia, lang, cortar);
  if (m.faltan.length && reserva) { usadas.push(reserva); familia = { ...familia, reserva: leer(reserva) }; m = componer(obra, a, familia, lang, cortar); }
  al("escribir");
  const prohibida = usadas.flatMap((x) => Object.values(x ?? {}).flat()).map(infoFuente).find((x) => x.error === "licencia");
  const datos = await maquetaPdf(m, familia, { titulo: obra.title, autor: m0.author, idioma: lang || undefined, resumen: m0.blurb, materias: m0.materias }, a.uso === "imprenta" ? { sangrado: a.cubSangrado, marcas: a.marcas, icc } : undefined);
  return { datos, compuesta: { paginas: m.paginas.length, fallos: m.fallos ?? [], ...(prohibida ? { licencia: prohibida.familia } : {}), ...(a.uso === "imprenta" && a.icc && !icc ? { sinPerfil: a.icc } : {}) } };
}

export async function exportar(tipo: Archivo, original: Node, lang: string, datos: DatosExportar, al: (p: Paso) => void = () => {}): Promise<Hecho> {
  const { maqueta, revisiones } = datos, obra = tipo === "docx" && revisiones ? original : obraFinal(original), a = ajustesDe(maqueta); // Word and EPUB have the same front matter as the PDF
  al("componer");
  if (tipo === "pdf") {
    const hecho = await pdf(obra, lang, a, datos, al);
    al("validar");
    exigir(validarPdf(hecho.datos), "PDF");
    return hecho;
  }
  const x = await import("./export.ts"), docx = tipo === "docx";
  const files = docx ? x.toDocxFiles(obra, papelDe(lang), a, lang || "es", { diseno: !!maqueta, revisiones }) : x.toEpubFiles(obra, lang || "es", a);
  al("validar");
  exigir(docx ? validarDocx(files) : validarEpub(files), docx ? "DOCX" : "EPUB");
  al("escribir");
  return { datos: await x.zip(files) };
}
