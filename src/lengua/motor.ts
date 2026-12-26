// The one engine of language rules (LEN-01). Every view of the app reads the findings that it gives.
// A rule reads one paragraph. It is better to miss an error than to flag a correct sentence. Test: node src/lengua/motor.test.ts
import { NADA, type Lexico } from "./lexico.ts";
import { estiloDe, type Estilo } from "../tipografia.ts";

export const IDIOMAS = ["es", "en", "pt", "fr", "de"] as const;
export type Idioma = (typeof IDIOMAS)[number];
export const PASADAS = ["estructura", "ritmo", "estilo", "correccion"] as const; // from the large to the small
export type Pasada = (typeof PASADAS)[number];
export const GRAVEDADES = ["alta", "media", "baja"] as const;
export type Gravedad = (typeof GRAVEDADES)[number];
export const FAMILIAS = ["tipografia", "doble", "homofono", "gramatica", "determinante", "adjetivo", "sujeto", "coma", "vocativo", "subordinada", "mayuscula", "grafia", "muletilla", "repeticion", "estilo", "narrativa", "ritmo", "estructura"] as const;
export type Familia = (typeof FAMILIAS)[number];
export interface Bilingue { es: string; en: string }

export interface Palabra { t: string; min: string; from: number; to: number; m: number; pega: boolean } // m: its reading in the lexicon; pega: only a space goes before the next word
export interface Parrafo { texto: string; previo: string; palabras: Palabra[] }
export interface Contexto { lang: string; idioma: Idioma | null; lex: Lexico; estilo: Estilo }
export interface Hallazgo { regla: string; from: number; to: number; sug?: string[]; segura?: boolean; detalle?: Bilingue } // detalle: when the reason depends on the text
type Encontrado = Omit<Hallazgo, "regla">;

export interface ReglaLengua {
  id: string; version: number; idiomas: Idioma[]; familia: Familia; pasada: Pasada; gravedad: Gravedad;
  porque: Bilingue; ejemplo: { mal: string; bien: string };
  viejas?: string[]; // the ids that the tool «Mesa de edición» gave it, if not this one: what the user ignored there stays ignored
  buscar: (p: Parrafo, ctx: Contexto) => Hallazgo[];
}

const PASADA_DE: Partial<Record<Familia, Pasada>> = { muletilla: "estilo", repeticion: "estilo", estilo: "estilo", narrativa: "estilo", ritmo: "ritmo", estructura: "estructura" };
type Arreglo = string | ((m: RegExpMatchArray) => string | string[] | undefined);
interface Mas { fix?: Arreglo; segura?: boolean; vale?: (m: RegExpMatchArray, p: Parrafo, ctx: Contexto) => boolean; viejas?: string[]; version?: number }

export const conCaso = (orig: string, r: string) => (r && /^\p{Lu}/u.test(orig) ? r[0].toUpperCase() + r.slice(1) : r);
// Makes the rules of a language. `que`: an expression, or a function that searches.
export const reglero = (...idiomas: Idioma[]) =>
  (id: string, familia: Familia, gravedad: Gravedad, que: RegExp | ((p: Parrafo, ctx: Contexto) => Encontrado[]), es: string, en: string, mal: string, bien: string, { fix, segura, vale, viejas, version = 1 }: Mas = {}): ReglaLengua => ({
    id, version, idiomas, familia, pasada: PASADA_DE[familia] ?? "correccion", gravedad, porque: { es, en }, ejemplo: { mal, bien }, ...(viejas ? { viejas } : {}),
    buscar: typeof que === "function" ? (p, ctx) => que(p, ctx).map((h) => ({ ...h, regla: id })) : (p, ctx) =>
      [...p.texto.matchAll(que)].filter((m) => !vale || vale(m, p, ctx)).map((m) => {
        const sug = fix === undefined ? [] : [typeof fix === "string" ? conCaso(m[0], fix) : fix(m) ?? []].flat();
        return { regla: id, from: m.index!, to: m.index! + m[0].length, ...(sug.length ? { sug } : {}), ...(segura ? { segura } : {}) };
      }),
  });
// A whole word or phrase: \b does not know letters with an accent.
export const w = (s: string, despues = "") => new RegExp(`(?<![\\p{L}])(?:${s})(?![\\p{L}])${despues}`, "giu");

const PALABRA = /\p{L}+(?:['’]\p{L}+)*|\p{N}+/gu, FRANCESA = /aujourd['’]hui|quelqu['’]une?|\p{L}+['’](?=\p{L})|\p{L}+|\p{N}+/giu; // «l'homme» is two words
export function parrafoDe(texto: string, previo: string, ctx: Contexto): Parrafo {
  const palabras: Palabra[] = [], frances = ctx.idioma === "fr";
  for (const m of texto.matchAll(frances ? FRANCESA : PALABRA)) {
    const min = m[0].toLowerCase().replace(/’/g, "'"), from = m.index!, to = from + m[0].length;
    // In German the capital letter is part of the word: «Morgen» and «morgen».
    // One half of a compound («Staats- und», «porta-voz») does not agree with what is next to it.
    const mitad = texto[from - 1] === "-" || texto[to] === "-";
    palabras.push({ t: m[0], min, from, to, m: mitad ? 0 : ctx.idioma === "de" ? ctx.lex(m[0]) : ctx.lex(min), pega: false });
  }
  for (let i = 0; i + 1 < palabras.length; i++) palabras[i].pega = /^\s+$/.test(texto.slice(palabras[i].to, palabras[i + 1].from)) || (frances && palabras[i].to === palabras[i + 1].from && /['’]$/.test(palabras[i].t));
  return { texto, previo, palabras };
}
// Whether the word `i` starts a sentence or a clause.
export const empieza = (p: Parrafo, i: number) => !i || /[.!?…:;—–«“"„»(¿¡\n]\s*$/.test(p.texto.slice(p.palabras[i - 1].to, p.palabras[i].from));
export const empiezaFrase = (p: Parrafo, i: number) => !i || /[.!?…—«“"„»¿¡\n][\s¿¡«“"„»]*$/.test(p.texto.slice(p.palabras[i - 1].to, p.palabras[i].from));

export const contexto = (lang: string, idioma: Idioma | null, lex: Lexico = NADA, estilo: Estilo = estiloDe(lang)): Contexto => ({ lang, idioma, lex, estilo });
export function revisar(texto: string, previo: string, reglas: ReglaLengua[], ctx: Contexto): Hallazgo[] {
  if (!/[\p{L}\p{N}]/u.test(texto)) return [];
  const p = parrafoDe(texto, previo, ctx);
  return reglas.flatMap((r) => r.buscar(p, ctx)).sort((a, b) => a.from - b.from || a.to - b.to);
}
