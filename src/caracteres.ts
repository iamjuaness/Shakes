// The characters that the keyboard does not have, and the ones that nobody sees (EDI-12). Test: node src/operaciones.test.ts
import type { Key } from "./i18n.ts";

// A character with a name in `i18n.ts`, for the ones that look the same as another. The others show themselves.
export const CON_NOMBRE = { "—": "car.raya", "–": "car.semirraya", "…": "car.puntos", "\u00a0": "car.duro", "\u202f": "car.finoDuro", "\u2009": "car.fino", "\u2011": "car.guionDuro", "\u00ad": "car.guionBlando" } as const satisfies Record<string, Key>;
export const COMILLAS = [..."«»“”‘’„‚"], SIMBOLOS = [..."§¶†‡•·°№ªº©®™×÷±≈½¼¾€£¥→←♪★⁂"];
export const usado = (previos: string[], c: string) => [c, ...previos.filter((x) => x !== c)].slice(0, 6);

// Controls of direction: a text in Arabic or in Hebrew needs them.
const DIRECCION = "\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069";
const TIPOS: [re: string, nombre: Key, signo: string][] = [
  ["\\u00a0|\\u202f|\\u2007", "ocu.duro", "°"], ["[\\u2000-\\u2006\\u2008-\\u200a\\u205f\\u3000]", "ocu.fino", "·"], [" {2,}", "ocu.doble", "·"],
  ["[\\u200b\\u2060\\ufeff]", "ocu.nulo", "|"], ["\\u00ad", "ocu.blando", "¬"], ["\\t", "ocu.tab", "→"], [`[${DIRECCION}]`, "ocu.direccion", "⇄"],
];
const OCULTOS = new RegExp(TIPOS.map(([re]) => `(${re})`).join("|"), "g");
export interface Oculto { from: number; to: number; nombre: Key; signo: string }
export const ocultosEn = (s: string): Oculto[] => [...s.matchAll(OCULTOS)].map((m) => { const [, nombre, signo] = TIPOS[m.slice(1).findIndex((x) => x !== undefined)]; return { from: m.index!, to: m.index! + m[0].length, nombre, signo: signo.repeat(signo === "·" ? m[0].length : 1) }; });

// What the bulk operation takes out. The hard spaces stay: the French needs them. So do the joiners, which some scripts and the emoji need.
export const sobrantes = (idioma: string) => new RegExp(`[\\u00ad\\u200b\\u2060\\ufeff${/^(?:ar|he|iw|fa|ur|yi)\b/i.test(idioma) ? "" : DIRECCION}]|\\t`, "g");
