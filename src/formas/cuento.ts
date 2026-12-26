// The length of a short story (FMT-06): the limits of a contest, and the part of the text that each moment has against a template. The data are in
// `ext.convocatoria`, by the id of the work. Pure. Test: node src/formas/formas.test.ts
import { nombreTramo, tramos } from "../tramos.ts";
import { countWords, scenes, totalWords, type Node, type Project } from "../tree.ts";

// The numbers are the part of the story, in %. Each list adds up to 100.
export const PLANTILLAS = {
  tres: { es: "Inicio, nudo y desenlace", en: "Beginning, middle and end", partes: [["Inicio", "Beginning", 25], ["Nudo", "Middle", 50], ["Desenlace", "End", 25]] },
  cuento: { es: "Cuento en cuatro momentos", en: "Story in four moments", partes: [["Inicio", "Beginning", 20], ["Conflicto", "Conflict", 45], ["Clímax", "Climax", 25], ["Final", "Ending", 10]] },
  freytag: { es: "Pirámide de Freytag", en: "Freytag's pyramid", partes: [["Exposición", "Exposition", 15], ["Acción ascendente", "Rising action", 35], ["Clímax", "Climax", 15], ["Acción descendente", "Falling action", 20], ["Desenlace", "Resolution", 15]] },
} as const satisfies Record<string, { es: string; en: string; partes: readonly (readonly [string, string, number])[] }>;
export type IdPlantilla = keyof typeof PLANTILLAS;
export const IDS_PLANTILLA = Object.keys(PLANTILLAS) as IdPlantilla[];

export interface Convocatoria { minimo?: number; maximo?: number; plantilla: IdPlantilla; partes: Record<string, number> } // partes: the moment that the user gave to a piece
const numero = (x: unknown) => (Number.isInteger(x) && (x as number) > 0 ? (x as number) : undefined);
export function leerConvocatoria(ext: Record<string, any> | undefined, obra: string): Convocatoria {
  const c = ext?.convocatoria?.[obra], minimo = numero(c?.minimo), maximo = numero(c?.maximo);
  return {
    ...(minimo ? { minimo } : {}), ...(maximo ? { maximo } : {}), plantilla: IDS_PLANTILLA.includes(c?.plantilla) ? c.plantilla : "tres",
    partes: c?.partes && typeof c.partes === "object" ? Object.fromEntries(Object.entries(c.partes).filter((x): x is [string, number] => Number.isInteger(x[1]) && (x[1] as number) >= 0)) : {},
  };
}
export const ponerConvocatoria = (p: Project, obra: string, x: Partial<Convocatoria>): Project => ({ ...p, ext: { ...p.ext, convocatoria: { ...p.ext?.convocatoria, [obra]: { ...p.ext?.convocatoria?.[obra], ...x } } } });

export interface Pieza { id: string; abrir: string; titulo: string; palabras: number }
// The pieces of a story: its parts, its sections, or the scenes of its one section.
export function piezasDe(obra: Node): Pieza[] {
  const caps = scenes(obra).map((s) => s.scene);
  if (obra.children.some((c) => c.kind === "part")) return obra.children.map((c) => ({ id: c.id, abrir: scenes(c)[0]?.scene.id ?? c.id, titulo: c.title, palabras: totalWords(c) }));
  if (caps.length === 1) return tramos(caps[0]).map((x) => ({ id: x.id, abrir: x.id, titulo: tramos(caps[0]).length > 1 ? nombreTramo(x) : caps[0].title, palabras: countWords(x.html) }));
  return caps.map((c) => ({ id: c.id, abrir: c.id, titulo: c.title, palabras: totalWords(c) }));
}
export interface Momento { nombre: string; previsto: number; palabras: number; real: number; piezas: Pieza[] } // previsto, real: in %
// Without a choice of the user, a piece goes to the moment with its name, and if there is none, to the one of its place in the story.
export function repartoDe(piezas: Pieza[], { plantilla, partes }: Pick<Convocatoria, "plantilla" | "partes">, en: boolean): Momento[] {
  const ps = PLANTILLAS[plantilla].partes, total = piezas.reduce((n, x) => n + x.palabras, 0), llano = (s: string) => s.trim().toLowerCase();
  const out: Momento[] = ps.map(([a, b, previsto]) => ({ nombre: en ? b : a, previsto, palabras: 0, real: 0, piezas: [] }));
  // The place of a piece is the middle of it, if all the pieces had the same length.
  const porLugar = (i: number) => { const en = ((i + 0.5) / piezas.length) * 100; let suma = 0; return Math.max(0, ps.findIndex((p) => (suma += p[2]) >= en)); };
  piezas.forEach((x, i) => {
    const propia = partes[x.id], nombre = ps.findIndex(([a, b]) => llano(a) === llano(x.titulo) || llano(b) === llano(x.titulo));
    const k = propia !== undefined && propia < ps.length ? propia : nombre >= 0 ? nombre : porLugar(i);
    out[k].piezas.push(x);
    out[k].palabras += x.palabras;
  });
  for (const m of out) m.real = total ? Math.round((m.palabras / total) * 100) : 0;
  return out;
}
