// The entries of a diary (FMT-04): each one has its date as a datum (`DatosEscena.fecha`), and not only in its title. Pure.
// Test: node src/formas/formas.test.ts
import { diaDe, diasDe, leerFecha, nombreMes, orden, type Calendario, type FechaMundo } from "../fecha.ts";
import { primera } from "../tramos.ts";
import { books, scenes, type Node } from "../tree.ts";

export interface Entrada { id: string; titulo: string; fecha?: FechaMundo }
// A project can have more than one diary: each one has its own days and its own order.
export const diariosDe = (raiz: Node): Entrada[][] => books(raiz).filter((o) => o.meta?.formato === "diary").map((o) => scenes(o).map(({ scene: s }) => ({ id: primera(s), titulo: s.title, fecha: s.escenas?.[primera(s)]?.fecha })));

// The days without an entry after each entry, in the order of time. Only two full dates have a number of days between them.
export function huecos(entradas: Entrada[], c?: Calendario): Map<string, number> {
  const dias = entradas.flatMap((e) => { const d = diaDe(e.fecha, c); return d === undefined ? [] : [{ id: e.id, d }]; }).sort((a, b) => a.d - b.d), out = new Map<string, number>();
  dias.forEach((x, i) => { const n = i + 1 < dias.length ? dias[i + 1].d - x.d - 1 : 0; if (n > 0) out.set(x.id, n); });
  return out;
}
// The entries that are out of order: the fewest ones that, if they go away, leave the others in the order of time. One wrong date marks one entry.
export function desordenadas(entradas: Entrada[], c?: Calendario): Set<string> {
  const l = entradas.filter((e) => e.fecha).map((e) => ({ id: e.id, d: orden(e.fecha!, c) })), colas: number[] = [], antes: number[] = []; // the longest list that does not go back
  l.forEach((x, i) => {
    let a = 0, b = colas.length;
    while (a < b) { const m = (a + b) >> 1; if (l[colas[m]].d <= x.d) a = m + 1; else b = m; }
    antes[i] = a ? colas[a - 1] : -1;
    colas[a] = i;
  });
  const bien = new Set<string>();
  for (let i = colas.length ? colas[colas.length - 1] : -1; i >= 0; i = antes[i]) bien.add(l[i].id);
  return new Set(l.filter((x) => !bien.has(x.id)).map((x) => x.id));
}

const IDIOMAS = ["es", "en", "fr", "de", "it", "pt"], plano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const nombres = new Map<string, number>(); // the months of the six languages, without accents
const mesDe = (s: string) => { if (!nombres.size) for (const l of IDIOMAS) for (let m = 1; m <= 12; m++) nombres.set(plano(nombreMes(m, l)), m); return nombres.get(plano(s)); };
// The date of a title: «24 de diciembre de 2026», «Lunes, 3 mai 1920», «December 24, 2026», «24/12/2026» or ISO. null: it has none, or two readings
// are possible (3/4/2026: `lang` decides, because only the English of the USA starts with the month).
export function fechaDelTitulo(titulo: string, lang: string): FechaMundo | null {
  const s = titulo.trim(), valida = (año: number, mes: number | undefined, dia: number) => (mes && mes <= 12 && dia >= 1 && dia <= diasDe(año, mes) ? { año, mes, dia } : null);
  const isoEn = /(?:^|\s)(\d{4}-\d\d-\d\d)(?=\s|$|[.,:;)])/.exec(s);
  if (isoEn) return leerFecha(isoEn[1]);
  const num = /(?:^|\s)(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?!\d)/.exec(s);
  if (num) { const [, a, b, y] = num.map(Number), usa = /^en(?:-US)?$/i.test(lang); return (usa ? valida(y, a, b) : valida(y, b, a)) ?? (usa ? valida(y, b, a) : null); }
  const dma = /(\d{1,2})(?:\.|º|er|\s?st|nd|rd|th)?\s+(?:de\s+|of\s+)?(\p{L}+)\.?,?\s+(?:de\s+|del\s+)?(\d{3,4})(?!\d)/u.exec(s);
  if (dma) return valida(Number(dma[3]), mesDe(dma[2]), Number(dma[1]));
  const mda = /(\p{L}+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{3,4})(?!\d)/u.exec(s);
  return mda ? valida(Number(mda[3]), mesDe(mda[1]), Number(mda[2])) : null;
}
export const mismaFecha = (a?: FechaMundo | null, b?: FechaMundo | null) => !!a && !!b && a.año === b.año && a.mes === b.mes && a.dia === b.dia;
