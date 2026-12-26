// One chronology (CRO-01): the facts of the world, the events of Story and the scenes, in the order of the time of the book.
// The data are in `project.ext.cronologia`. The facts of the old tool «Cronología del mundo» are there too, and they have only a year.
// Test: node src/cronologia.test.ts
import { porFecha, sanearFecha, textoAño, textoFecha, type Calendario, type Epocas, type FechaMundo } from "./fecha.ts";
import { leerHistoria } from "./relato.ts";
import { listaEscenas } from "./tramos.ts";
import type { Node, Project } from "./tree.ts";

export interface Era { id: string; nombre: string; desde: number; hasta?: number } // without `hasta`, it did not end
export interface Hecho extends FechaMundo { id: string; titulo: string; texto: string; fichas: string[] }
export interface Crono extends Epocas { calendario?: Calendario; eras: Era[]; hechos: Hecho[] }
export const TIPOS = ["escena", "evento", "hecho"] as const;
export interface Suceso { tipo: (typeof TIPOS)[number]; id: string; titulo: string; fecha?: FechaMundo; escenaId?: string; detalle?: string }

const objetos = (x: unknown): any[] => (Array.isArray(x) ? x.filter((v) => v && typeof v === "object") : []);
const texto = (x: unknown) => (typeof x === "string" ? x : "");
// Tolerant read: what is damaged is not on the screen, and it never stops the app.
export function leerCrono(ext: Record<string, any> | undefined): Crono {
  const c = ext?.cronologia, cal = c?.calendario;
  const meses = objetos(cal?.meses).filter((m) => typeof m.nombre === "string" && Number.isInteger(m.dias) && m.dias > 0);
  return {
    ...(meses.length ? { calendario: { nombre: texto(cal.nombre), meses, semana: (Array.isArray(cal.semana) ? cal.semana : []).filter((d: unknown) => typeof d === "string") } } : {}),
    antes: texto(c?.antes), despues: texto(c?.despues),
    eras: objetos(c?.eras).filter((e) => typeof e.id === "string" && Number.isInteger(e.desde)).map((e) => ({ ...e, nombre: texto(e.nombre), hasta: Number.isInteger(e.hasta) ? e.hasta : undefined })),
    hechos: objetos(c?.hechos).filter((h) => typeof h.id === "string" && sanearFecha(h)).map((h) => ({ ...h, titulo: texto(h.titulo), texto: texto(h.texto), fichas: Array.isArray(h.fichas) ? h.fichas : [] })),
  };
}
// `patch` goes over what is in the file: data that this version does not know stay there.
export const ponerCrono = (p: Project, patch: Partial<Crono>): Project => ({ ...p, ext: { ...p.ext, cronologia: { ...leerCrono(undefined), ...p.ext?.cronologia, ...patch } } });
export const fechaDe = ({ año, mes, dia, hora }: FechaMundo): FechaMundo => ({ año, ...(mes ? { mes } : {}), ...(mes && dia ? { dia } : {}), ...(hora ? { hora } : {}) });

// Everything that can have a date, in the order of the book: scenes, events, facts.
export const sucesos = (book: Node, ext: Record<string, any> | undefined): Suceso[] => [
  ...listaEscenas(book).map((x): Suceso => ({ tipo: "escena", id: x.id, titulo: x.titulo, escenaId: x.id, fecha: x.datos?.fecha })),
  ...leerHistoria(ext).eventos.map((e): Suceso => ({ tipo: "evento", id: e.id, titulo: e.titulo, escenaId: e.escenaId, fecha: e.fecha })),
  ...leerCrono(ext).hechos.map((h): Suceso => ({ tipo: "hecho", id: h.id, titulo: h.titulo, detalle: h.texto, fecha: fechaDe(h) })),
];
export const enOrden = (l: Suceso[], c?: Calendario): Suceso[] => [...l].sort((a, b) => porFecha(a.fecha, b.fecha, c)); // the ones without a date go last

// The era of a year. If two eras have it, the one that started later is the more exact one.
export const eraDe = (año: number, eras: Era[]): Era | undefined => eras.filter((e) => año >= e.desde && (e.hasta === undefined || año <= e.hasta)).sort((a, b) => b.desde - a.desde)[0];
// Groups of things together in time that are in the same era. `lista` is in order. What has no date is not here.
export function porEra(lista: Suceso[], eras: Era[]): { era?: Era; lista: Suceso[] }[] {
  const out: { era?: Era; lista: Suceso[] }[] = [];
  for (const s of lista) {
    if (!s.fecha) continue;
    const era = eraDe(s.fecha.año, eras), ult = out[out.length - 1];
    if (ult && ult.era?.id === era?.id) ult.lista.push(s); else out.push({ era, lista: [s] });
  }
  return out;
}
export const rangoEra = (e: Era, c: Epocas) => `${textoAño(e.desde, c)} – ${e.hasta === undefined ? "…" : textoAño(e.hasta, c)}`;

export function aMarkdown(titulo: string, lista: Suceso[], c: Crono, lang: string, nombre: (id: string) => string | undefined): string {
  const fichas = new Map(c.hechos.map((h) => [h.id, h.fichas.map(nombre).filter(Boolean).join(", ")]));
  return `# ${titulo}\n\n${porEra(enOrden(lista, c.calendario), c.eras).map(({ era, lista: l }) => (era ? `## ${era.nombre} (${rangoEra(era, c)})\n\n` : "")
    + l.map((s) => `- **${textoFecha(s.fecha!, lang, c)}** · ${s.titulo}${s.detalle?.trim() ? `: ${s.detalle.trim()}` : ""}${fichas.get(s.id) ? ` _(${fichas.get(s.id)})_` : ""}`).join("\n")).join("\n\n")}\n`;
}
