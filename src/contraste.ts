// The plan against the text (NAR-01). It makes no new data: `medirPlan` reads the text of a chapter in the Worker (`analisis.ts`), and `contrastar`
// compares the result with the data of the scene, its goal and the plots. Each notice is a possible difference: the writer decides.
// Test: node src/contraste.test.ts
import { bloquesDe } from "./bloques.ts";
import { palabrasDe, tramasDe, type Fila, type Lugar } from "./escaleta.ts";
import { narradorDe } from "./lengua/narracion.ts";
import { menciones, type Decisiones } from "./menciones.ts";
import type { Beat, Trama } from "./relato.ts";
import { tramos } from "./tramos.ts";
import { namesOf, type Card, type Node } from "./tree.ts";

// What the text of a scene says. nombrados: the characters. dudosos: the ones that share a name with another card. dentro: the ones that the narrator
// knows from the inside.
export interface Medida { id: string; palabras: number; nombrados: string[]; dudosos: string[]; persona: "primera" | "tercera" | null; dentro: string[] }
export function medirPlan(cap: Node, lang: string, cards: Card[], dec: Decisiones): Medida[] {
  const gente = cards.filter((c) => c.type === "character" && namesOf(c).length);
  return tramos(cap).map((x) => {
    const suyos = menciones({ id: cap.id, kind: "chapter", title: "", content: x.html, children: [] }, cards, dec).filter((m) => m.card.type === "character"), ids = (ambigua: boolean) => suyos.filter((m) => m.ambigua === ambigua).map((m) => m.card.id);
    const { persona, dentro } = narradorDe(bloquesDe(x.html).filter((b) => !b.codigo).map((b) => b.texto), lang, gente.map(namesOf));
    return { id: x.id, palabras: palabrasDe(x), nombrados: ids(false), dudosos: ids(true), persona, dentro: dentro.map((i) => gente[i].id) };
  });
}

export const DESVIO = 30; // %: more than this, up or down, is a notice
export type AvisoPlan =
  | { tipo: "falta" | "sobra"; ids: string[] } // in the plan and not in the text, or in the text and not in the plan
  | { tipo: "meta" | "metaCap"; pct: number } // how much the words go over or under the goal of the scene, or of its chapter
  | { tipo: "beat"; trama: string; texto: string } // a beat of a scene without text
  | { tipo: "otroPov" | "povPrimera"; ids: string[] }; // the narrator is in another head, or says «I» and also gives the name of the point of view
// The % over (+) or under (-) the goal, or 0 if it is near.
export const desvio = (palabras: number, meta = 0): number => { const pct = meta ? Math.round((palabras / meta - 1) * 100) : 0; return Math.abs(pct) > DESVIO ? pct : 0; };
export function contrastar(f: Fila, m: Medida, personajes: Set<string>, beats: { trama: Trama; beats: Beat[] }[]): AvisoPlan[] {
  if (!m.palabras) return beats.flatMap((e) => e.beats.map((b): AvisoPlan => ({ tipo: "beat", trama: e.trama.nombre, texto: b.texto })));
  const { pov, presentes = [] } = f.datos, plan = [...new Set([pov, ...presentes])].filter((id): id is string => !!id && personajes.has(id)), out: AvisoPlan[] = [];
  const falta = plan.filter((id) => !m.nombrados.includes(id) && !m.dudosos.includes(id) && !(id === pov && m.persona === "primera")); // «I» has no name in the text
  const sobra = presentes.some((id) => personajes.has(id)) ? m.nombrados.filter((id) => !plan.includes(id)) : []; // without a list of people there is nothing to compare
  if (falta.length) out.push({ tipo: "falta", ids: falta });
  if (sobra.length) out.push({ tipo: "sobra", ids: sobra });
  const pct = desvio(m.palabras, f.meta);
  if (pct) out.push({ tipo: "meta", pct });
  const otros = m.dentro.filter((id) => id !== pov);
  if (pov && m.persona === "tercera" && otros.length && !m.dentro.includes(pov)) out.push({ tipo: "otroPov", ids: otros });
  if (pov && m.persona === "primera" && m.dentro.includes(pov)) out.push({ tipo: "povPrimera", ids: [pov] });
  return out;
}
// The beats that are in no scene of this work: the writer did not choose one, or the scene is not there now.
export function beatsSinEscena(ls: Lugar[], tramas: Trama[]): { trama: Trama; beat: Beat }[] {
  const con = new Set([...tramasDe(ls, tramas).values()].flat().flatMap((e) => e.beats));
  return tramas.flatMap((trama) => trama.beats.filter((b) => !con.has(b)).map((beat) => ({ trama, beat })));
}
