// What the tool «Guion» counts in a script (FMT-05). All of it comes from the lines and from the names that speak: it makes no new data.
// Pure. Test: node src/guion/desglose.test.ts
import { countWords, scenes, type Node } from "../tree.ts";
import { lineas, type Linea } from "./guion.ts";

const nombre = (t: string) => t.replace(/\s*\(.*\)\s*$/, "").toUpperCase(), palabras = (t: string) => countWords(t.replace(/&/g, "&amp;").replace(/</g, "&lt;")); // countWords reads HTML

// ---------- Who speaks (theatre and audio) ----------
export interface Cuenta { parlamentos: number; palabras: number }
export interface Voz extends Cuenta { nombre: string; escenas: number; actos: Cuenta[] } // actos: in the order of `actos`
// A speech is what one name says until another element comes. A note in brackets does not end it, and its words do not count.
export function elenco(obra: Node): { actos: string[]; voces: Voz[] } {
  const ss = scenes(obra), actos = [...new Set(ss.map((s) => s.path))], m = new Map<string, Voz>();
  for (const { scene, path } of ss) {
    const aqui = new Set<string>(), k = actos.indexOf(path);
    let quien = "", abierto = false;
    for (const l of lineas(scene.content)) {
      if (l.e === "character") { quien = nombre(l.t); abierto = false; continue; }
      if (l.e === "paren") continue;
      if (l.e !== "dialogue" || !quien) { quien = ""; continue; }
      let v = m.get(quien);
      if (!v) m.set(quien, (v = { nombre: quien, parlamentos: 0, palabras: 0, escenas: 0, actos: actos.map(() => ({ parlamentos: 0, palabras: 0 })) }));
      const n = palabras(l.t);
      for (const x of [v, v.actos[k]]) { x.palabras += n; if (!abierto) x.parlamentos++; }
      abierto = true;
      if (!aqui.has(quien)) { aqui.add(quien); v.escenas++; }
    }
  }
  return { actos, voces: [...m.values()].sort((a, b) => b.palabras - a.palabras) };
}

// ---------- Places and times of day (film) ----------
export interface EnLugar { id: string; n: number; tipo: string; momento: string; escena?: string } // n: the number of the scene. escena: its title, if it is not a heading
export interface Sitio { lugar: string; escenas: EnLugar[] }
// «INT. CASA DE ANA - COCINA - NOCHE»: what is after the last dash is the time of day.
export function leerEncabezado(t: string): { tipo: string; lugar: string; momento: string } | null {
  const m = /^(INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|I\/E|INT|EXT|EST)[.\s]+(.+)$/i.exec(t.trim().toUpperCase());
  if (!m) return null;
  const [, lugar, momento = ""] = /^(.*?)(?:\s+[-–—]\s*([^-–—]+))?$/.exec(m[2].trim()) ?? [, m[2]];
  return { tipo: m[1].replace(/[.\s]/g, "").replace("I/E", "INT/EXT").replace("EXT/INT", "INT/EXT"), lugar: (lugar ?? "").trim(), momento: momento.trim() };
}
export function sitios(obra: Node): Sitio[] {
  const m = new Map<string, EnLugar[]>();
  scenes(obra).forEach(({ scene }, i) => { for (const l of lineas(scene.content)) {
    const x = l.e === "heading" ? leerEncabezado(l.t) : null;
    if (x) m.set(x.lugar, [...(m.get(x.lugar) ?? []), { id: scene.id, n: i + 1, tipo: x.tipo, momento: x.momento, ...(leerEncabezado(scene.title) ? {} : { escena: scene.title }) }]);
  } });
  return [...m].map(([lugar, escenas]) => ({ lugar, escenas })).sort((a, b) => b.escenas.length - a.escenas.length || a.lugar.localeCompare(b.lugar));
}

// ---------- Panels (comic) ----------
// The usual limits of the trade: more words than these ones leave no room for the drawing.
export const MAX_VINETA = 35, MAX_PAGINA = 210;
export interface Vineta { nombre: string; palabras: number }
export interface PaginaComic { id: string; titulo: string; vinetas: Vineta[]; palabras: number }
export const paginasComic = (obra: Node): PaginaComic[] => scenes(obra).map(({ scene }) => {
  const vinetas: Vineta[] = [];
  for (const l of lineas(scene.content)) {
    if (l.e === "heading") vinetas.push({ nombre: l.t, palabras: 0 });
    else if (l.e === "dialogue" || l.e === "caption") { if (!vinetas.length) vinetas.push({ nombre: "", palabras: 0 }); vinetas[vinetas.length - 1].palabras += palabras(l.t); } // a text before the first panel
  }
  return { id: scene.id, titulo: scene.title, vinetas, palabras: vinetas.reduce((n, v) => n + v.palabras, 0) };
});

// ---------- Sounds and time (audio) ----------
const POR_MINUTO = 150; // words that a person reads aloud in one minute
export interface Sonido { tipo: "music" | "action"; texto: string; segundos: number }
export interface EscenaAudio { id: string; titulo: string; sonidos: Sonido[]; segundos: number }
// «(10 s)», «10 segundos», «2 min», «(1:30)», «1'30"». 0: the text does not say it. «10:30» without brackets can be an hour of the day.
export function duracion(t: string): number {
  const junto = /\((\d{1,2}):([0-5]\d)\)/.exec(t) ?? /(\d{1,2})\s*['′]\s*([0-5]?\d)\s*(?:["″]|'')/.exec(t);
  if (junto) return Number(junto[1]) * 60 + Number(junto[2]);
  const n = (re: RegExp) => Number(re.exec(t)?.[1].replace(",", ".") ?? 0);
  return Math.round(n(/(\d+(?:[.,]\d+)?)\s*(?:min|mins|minutos?|minutes?)(?![\p{L}\d])/iu) * 60 + n(/(\d+(?:[.,]\d+)?)\s*(?:s|seg|segs|segundos?|secs?|seconds?|″|")(?![\p{L}\d])/iu));
}
const habla = (l: Linea) => l.e === "dialogue" || l.e === "caption";
export const escenasAudio = (obra: Node): EscenaAudio[] => scenes(obra).map(({ scene }) => {
  const ls = lineas(scene.content), sonidos = ls.filter((l) => l.e === "music" || l.e === "action").map((l): Sonido => ({ tipo: l.e as Sonido["tipo"], texto: l.t, segundos: duracion(l.t) }));
  return { id: scene.id, titulo: scene.title, sonidos, segundos: Math.round((ls.filter(habla).reduce((n, l) => n + palabras(l.t), 0) / POR_MINUTO) * 60) + sonidos.reduce((n, s) => n + s.segundos, 0) };
});
export const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
