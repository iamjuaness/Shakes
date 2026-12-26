// The numbers of the report of the review (LEN-06): readability, length of the sentences and of the paragraphs, variety and dialogue.
// Test: node src/metricas.test.ts
import { bloquesDe, dichoEn } from "./bloques.ts";
import type { Node } from "./tree.ts";
import type { Bilingue } from "./lengua/motor.ts";

const PALABRA = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
const palabras = (s: string): string[] => s.match(PALABRA) ?? [];
// A sentence ends in a sign with a space and a capital after it. «—¿Vienes? —dijo Ana.» is one sentence.
export const frases = (t: string): string[] => t.split(/(?<=[.!?…][»”"’)\]]*)\s+(?=[\p{Lu}\p{N}¿¡«“"„(\[]|[—–]\s?[\p{Lu}¿¡«“])/u).filter((s) => /[\p{L}\p{N}]/u.test(s));

// ---------- Readability ----------
// The syllables come from the groups of vowels, so the number is approximate. `fuerte`: two of them next to each other are two syllables.
const NUCLEOS: Record<string, { grupo: RegExp; fuerte?: RegExp; mudas?: RegExp }> = {
  es: { grupo: /[aeiouáéíóúü]+/g, fuerte: /[aeoáéó](?=[aeoáéó])|[íú](?=[aeoáéó])|[aeoáéó](?=[íú])/g },
  pt: { grupo: /[aeiouáéíóúâêôãõàü]+/g, fuerte: /[aeoáéóâêôà](?=[aeoáéóâêôà])|[íú](?=[aeoáéó])|[aeoáéó](?=[íú])/g },
  fr: { grupo: /[aeiouyàâäéèêëîïôöùûüœæ]+/g, fuerte: /é(?=[aeoâè])|[aeoué](?=[ïëü])/g, mudas: /(?<=[^aeiouyàâäéèêëîïôöùûüœæ])es?$|(?<=[aeiouyàâäéèêëîïôöùûüœæ])es?$/ },
  de: { grupo: /[aeiouyäöü]+/g, fuerte: /(?:ei|ai|ey|ay|au|eu|äu|ie|aa|ee|oo|[aeiouyäöü])(?=[aeiouyäöü])/g },
  en: { grupo: /[aeiouy]+/g, fuerte: /i(?=[ao](?!u|n$))|[eu](?=o)|y(?=i)/g, mudas: /(?<=[^aeiouy])e$(?<![^aeiouy]le)|(?<=[^aeiouytd])ed$|(?<=[^aeiouysxzcgh])es$(?<![^aeiouy]les)/ },
};
export function silabas(palabra: string, idioma: string): number {
  const x = NUCLEOS[idioma];
  if (!x) return 0;
  let w = palabra.toLowerCase();
  if (idioma === "es" || idioma === "pt") w = w.replace(/([qg])u(?=[eiéí])/g, "$1"); // the u has no sound: «guerra», «quien»
  if (x.mudas) { const corta = w.replace(x.mudas, ""); if (corta.match(x.grupo)) w = corta; }
  const grupos = w.match(x.grupo) ?? [];
  if (idioma === "de") return Math.max(1, grupos.reduce((n, g) => n + (g.match(/ei|ai|ey|ay|au|eu|äu|ie|aa|ee|oo|[aeiouyäöü]/g) ?? []).length, 0));
  return Math.max(1, grupos.reduce((n, g) => n + 1 + (x.fuerte ? (g.match(x.fuerte) ?? []).length : 0), 0));
}
// 100 is very easy and 0 is very difficult. f: words for each sentence. s: syllables for each word.
// es: Szigriszt-Pazos (1993). en: Flesch (1948). fr: Kandel and Moles (1958). de: Amstad (1978). pt: Flesch adapted by Martins and others (1996).
export const FORMULAS: Record<string, { nombre: string; de: (f: number, s: number) => number; bandas: readonly number[] }> = {
  es: { nombre: "Szigriszt-Pazos", de: (f, s) => 206.835 - 62.3 * s - f, bandas: [40, 55, 65, 80] }, // the bands of the INFLESZ scale
  en: { nombre: "Flesch", de: (f, s) => 206.835 - 1.015 * f - 84.6 * s, bandas: [30, 50, 70, 80] },
  fr: { nombre: "Kandel-Moles", de: (f, s) => 207 - 1.015 * f - 73.6 * s, bandas: [30, 50, 70, 80] },
  de: { nombre: "Amstad", de: (f, s) => 180 - f - 58.5 * s, bandas: [30, 50, 70, 80] },
  pt: { nombre: "Flesch-Martins", de: (f, s) => 248.835 - 1.015 * f - 84.6 * s, bandas: [30, 50, 70, 80] },
};
const idiomaDe = (lang: string) => lang.toLowerCase().split(/[-_]/)[0];
export const formulaDe = (lang: string) => FORMULAS[idiomaDe(lang)] ?? null;
// 1 (very difficult) to 5 (very easy): the texts `lv.1` … `lv.5`.
export const nivel = (n: number, lang: string) => 1 + (formulaDe(lang)?.bandas ?? []).filter((x) => n >= x).length;

// ---------- Numbers of a chapter ----------
export interface Reparto { mediana: number; p90: number; max: number }
export interface Metricas {
  palabras: number; frase: Reparto; parrafo: Reparto; ritmo: number; dialogo: number; // ritmo: how much the length of the sentences changes, in %. dialogo: % of the words
  legible: number | null; variedad: number | null; // legible: null if the language has no formula. variedad: different words in each 500, null if the text is shorter
  igualInicio: number; igualLargo: number; // the groups of three sentences or more that start the same way, or that have the same length
}
const reparto = (xs: number[]): Reparto => { const o = [...xs].sort((a, b) => a - b), en = (q: number) => o[Math.min(o.length - 1, Math.floor(o.length * q))] ?? 0; return { mediana: en(0.5), p90: en(0.9), max: en(1) }; };
// The groups of three sentences or more in a row with the same value.
const seguidas = <T>(xs: T[], igual: (a: T, b: T) => boolean) => { let grupos = 0, n = 1; for (let i = 1; i <= xs.length; i++) { if (i < xs.length && igual(xs[i - 1], xs[i])) n++; else { if (n >= 3) grupos++; n = 1; } } return grupos; };
const VENTANA = 500;

export function metricas(cap: Pick<Node, "content">, lang: string): Metricas {
  const parrafos = bloquesDe(cap.content).filter((b) => !b.codigo).map((b) => b.texto).filter((x) => /[\p{L}\p{N}]/u.test(x));
  const todas = parrafos.map(palabras), lista = parrafos.map((p) => frases(p).map((f) => { const ws = palabras(f); return { n: ws.length, inicio: ws[0]?.toLowerCase() ?? "" }; }));
  const ws = todas.flat(), largos = lista.flat().map((f) => f.n), media = largos.length ? ws.length / largos.length : 0, desvio = largos.length ? Math.sqrt(largos.reduce((s, x) => s + (x - media) ** 2, 0) / largos.length) : 0;
  const formula = formulaDe(lang), idioma = idiomaDe(lang), letras = ws.filter((w) => /\p{L}/u.test(w));
  let distintas = 0, ventanas = 0;
  for (let i = 0; i + VENTANA <= ws.length; i += VENTANA) { distintas += new Set(ws.slice(i, i + VENTANA).map((w) => w.toLowerCase())).size; ventanas++; }
  const dichas = parrafos.reduce((n, p) => n + dichoEn(p).reduce((s, [a, b]) => s + palabras(p.slice(a, b)).length, 0), 0);
  return {
    palabras: ws.length, frase: reparto(largos), parrafo: reparto(todas.map((x) => x.length)), ritmo: media ? Math.round((desvio / media) * 100) : 0, dialogo: ws.length ? Math.round((dichas / ws.length) * 100) : 0,
    legible: formula && letras.length ? Math.round(Math.min(100, Math.max(0, formula.de(media, letras.reduce((s, w) => s + silabas(w, idioma), 0) / letras.length)))) : null,
    variedad: ventanas ? Math.round(distintas / ventanas) : null,
    igualInicio: lista.reduce((n, fs) => n + seguidas(fs, (a, b) => a.inicio === b.inicio), 0), igualLargo: lista.reduce((n, fs) => n + seguidas(fs, (a, b) => a.n === b.n), 0),
  };
}

// What to look at in each chapter. `porMil`: the findings of style and of narrative for each thousand words.
export function avisos(caps: { m: Metricas; porMil: { estilo: number; narrativa: number } }[]): Bilingue[][] {
  const con = caps.map((c) => c.m.palabras).filter(Boolean).sort((a, b) => a - b), mediana = con[Math.floor(con.length / 2)] ?? 0;
  return caps.map(({ m, porMil }) => {
    const out: Bilingue[] = [], si = (hay: boolean, es: string, en: string) => { if (hay) out.push({ es, en }); };
    if (!m.palabras) return [{ es: "Vacío.", en: "Empty." }];
    si(con.length > 2 && m.palabras > mediana * 1.7, `Mucho más largo que el resto (mediana ${mediana}): ¿dividirlo o podarlo?`, `Much longer than the rest (median ${mediana}): split or trim?`);
    si(con.length > 2 && m.palabras < mediana * 0.4, `Mucho más corto que el resto (mediana ${mediana}): ¿le falta desarrollo?`, `Much shorter than the rest (median ${mediana}): underdeveloped?`);
    si(m.frase.mediana > 25, "Frases muy largas: alterna con frases cortas.", "Long sentences: mix in short ones.");
    si(m.palabras > 200 && m.ritmo < 40, "Ritmo monótono: las frases miden casi lo mismo.", "Flat rhythm: sentences are all about the same length.");
    si(m.igualInicio > 0, `Tres frases seguidas o más empiezan igual (${m.igualInicio}).`, `Three sentences or more in a row start the same way (${m.igualInicio}).`);
    si(m.igualLargo > 0, `Tres frases seguidas o más miden lo mismo (${m.igualLargo}).`, `Three sentences or more in a row have the same length (${m.igualLargo}).`);
    si(m.palabras > 800 && m.dialogo < 5, "Casi sin diálogo: ¿hay alguna escena que pueda mostrarse hablando?", "Hardly any dialogue: could a moment be shown through speech?");
    si(m.dialogo > 75, "Casi todo diálogo: asegura que se vea dónde están y qué hacen.", "Almost all dialogue: make sure we see where they are and what they do.");
    si(porMil.narrativa > 8, "Se cuenta más de lo que se muestra.", "More telling than showing.");
    si(porMil.estilo > 40, "Muchos problemas de estilo: dale una pasada línea a línea.", "Many style issues: give it a line edit.");
    return out;
  });
}
