// Hoja de estilo (EDT-01): nombres, apodos y términos inventados que la obra usa a propósito. El corrector los da por buenos.
// Viven en `project.ext.estilo`. Test: node src/estilo.test.ts
import { anadirGrafia, leerEditorial } from "./pasadas.ts";
import { DIALOGOS, PARES } from "./tipografia.ts";
import type { Card } from "./tree.ts";

export const TIPOS_TERMINO = ["nombre", "alias", "inventado"] as const;
export type TipoTermino = (typeof TIPOS_TERMINO)[number];
export interface Termino { id: string; texto: string; tipo: TipoTermino; nota?: string }

export const leerTerminos = (ext: Record<string, any> | undefined): Termino[] =>
  Array.isArray(ext?.estilo) ? ext!.estilo.filter((x: any) => x && typeof x.texto === "string" && TIPOS_TERMINO.includes(x.tipo)) : [];

// Sin vacíos ni repetidos (ignora mayúsculas). Misma referencia si no cambia nada.
export function anadirTermino(ts: Termino[], texto: string, tipo: TipoTermino, id = crypto.randomUUID()): Termino[] {
  const limpio = texto.trim();
  return !limpio || ts.some((x) => x.texto.toLowerCase() === limpio.toLowerCase()) ? ts : [...ts, { id, texto: limpio, tipo }];
}
// The definition of a term: the terms with one are the glossary of the book (MAQ-10).
export const definirTermino = (ts: Termino[], id: string, nota: string): Termino[] => ts.map((x) => (x.id === id ? { ...x, nota: nota.trimStart() || undefined } : x));
export const glosa = (ext: Record<string, any> | undefined): [string, string][] => leerTerminos(ext).flatMap((x) => (typeof x.nota === "string" && x.nota.trim() ? [[x.texto, x.nota.trim()] as [string, string]] : []));
// The settings of the pages with the glossary of the project. The project does not keep a copy of it in the settings.
export const conGlosa = <T extends { glosario?: boolean } | undefined>(maqueta: T, ext: Record<string, any> | undefined): T => (maqueta?.glosario ? { ...maqueta, glosa: glosa(ext) } : maqueta);
export const quitarTermino = (ts: Termino[], id: string): Termino[] => ts.filter((x) => x.id !== id);

// El corrector ya sabe ignorar los nombres de las fichas: los términos se le pasan con el mismo formato.
export const comoFichas = (ts: Termino[]): Card[] => ts.map((x) => ({ id: x.id, type: "object", name: x.texto, notes: "" }));

// ---------- The style sheet in a file (LEN-05) ----------
const TIPO = "shakes-estilo";
// The terms, the spellings, the capitals, the quotes, the dashes and the limit of the numbers in words.
export function copiarHoja(ext: Record<string, any> | undefined): string {
  const { grafias, numeros } = leerEditorial(ext), { comillas, internas, dialogo } = ext?.tipografia ?? {};
  return JSON.stringify({ tipo: TIPO, version: 1, terminos: leerTerminos(ext).map(({ id: _, ...x }) => x), grafias: grafias.map(({ de, a }) => ({ de, a })), numeros, tipografia: { comillas, internas, dialogo } }, null, 2);
}
// The definition of a term that comes from a file. The one that the project has stays.
const conNota = (ts: Termino[], texto: string, nota: unknown) => (typeof nota === "string" ? ts.map((x) => (!x.nota && x.texto.toLowerCase() === texto.trim().toLowerCase() ? { ...x, nota } : x)) : ts);
// Puts a sheet in the project. Nothing goes away: a spelling of the file replaces the one of the project for the same word. null: another file.
export function ponerHoja(ext: Record<string, any> | undefined, texto: string): { ext: Record<string, any>; texto: string; terminos: number; grafias: number } | null {
  let x: any;
  try { x = JSON.parse(texto); } catch { return null; }
  if (x?.tipo !== TIPO) return null;
  const antes = leerTerminos(ext), e = leerEditorial(ext), nuevo = leerEditorial({ editorial: { grafias: (Array.isArray(x.grafias) ? x.grafias : []).map((g: any) => ({ ...g, id: "x" })), numeros: x.numeros } }), h = x.tipografia ?? {};
  const terminos = (Array.isArray(x.terminos) ? x.terminos : []).reduce((ts: Termino[], v: any) => (typeof v?.texto === "string" && TIPOS_TERMINO.includes(v.tipo) ? conNota(anadirTermino(ts, v.texto, v.tipo), v.texto, v.nota) : ts), antes);
  const editorial = nuevo.grafias.reduce((r, g) => anadirGrafia(r, g.de, g.a), { ...e, numeros: x.numeros === undefined ? e.numeros : nuevo.numeros }), hay = new Set(e.grafias.map((g) => `${g.de}\n${g.a}`));
  const tipografia = { ...ext?.tipografia, ...Object.fromEntries((["comillas", "internas", "dialogo"] as const).filter((k) => ((k === "dialogo" ? DIALOGOS : PARES) as readonly unknown[]).includes(h[k])).map((k) => [k, h[k]])) };
  return { ext: { estilo: terminos, editorial, tipografia }, texto, terminos: terminos.length - antes.length, grafias: editorial.grafias.filter((g) => !hay.has(`${g.de}\n${g.a}`)).length };
}
