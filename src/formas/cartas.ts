// The letters of an epistolary novel (FMT-04): who writes, who reads, and which letter each one answers. The data are in the data of the scene
// (`DatosEscena`), by the id of the card. Pure. Test: node src/formas/formas.test.ts
import { orden, porFecha, type Calendario, type FechaMundo } from "../fecha.ts";
import { primera } from "../tramos.ts";
import { scenes, type Node } from "../tree.ts";

export interface Carta { id: string; titulo: string; de?: string; para?: string; lugar?: string; fecha?: FechaMundo; responde?: string } // id, responde: of the chapter
export const cartasDe = (obra: Node): Carta[] => scenes(obra).map(({ scene: s }) => {
  const { remite: de, destinatario: para, lugar, fecha, responde } = s.escenas?.[primera(s)] ?? {};
  return { id: s.id, titulo: s.title, de, para, lugar, fecha, responde };
});

export interface Hilo { pareja: [string, string]; cartas: Carta[] }
// One thread for each pair, whoever writes. The order is the one of time if all the letters have a date, and if not the one of the book.
export function hilosDe(cartas: Carta[], c?: Calendario): Hilo[] {
  const m = new Map<string, Hilo>();
  for (const x of cartas) {
    if (!x.de || !x.para) continue;
    const k = [x.de, x.para].sort().join("|"), h = m.get(k);
    if (h) h.cartas.push(x); else m.set(k, { pareja: [x.de, x.para], cartas: [x] });
  }
  return [...m.values()].map((h) => (h.cartas.every((x) => x.fecha) ? { ...h, cartas: [...h.cartas].sort((a, b) => porFecha(a.fecha, b.fecha, c)) } : h)).sort((a, b) => b.cartas.length - a.cartas.length);
}
// The letters that have a date before the letter that they answer. With only a year or a month, the end of that time counts: there is no doubt.
export function antesDeTiempo(cartas: Carta[], c?: Calendario): Map<string, Carta> {
  const por = new Map(cartas.map((x) => [x.id, x])), out = new Map<string, Carta>();
  for (const x of cartas) {
    const o = x.responde ? por.get(x.responde) : undefined;
    if (!o?.fecha || !x.fecha) continue;
    const corta = (f: FechaMundo, g: FechaMundo): FechaMundo => ({ año: f.año, ...(g.mes && f.mes ? { mes: f.mes, ...(g.dia && f.dia ? { dia: f.dia, ...(g.hora && f.hora ? { hora: f.hora } : {}) } : {}) } : {}) });
    if (orden(corta(x.fecha, o.fecha), c) < orden(corta(o.fecha, x.fecha), c)) out.set(x.id, o);
  }
  return out;
}
