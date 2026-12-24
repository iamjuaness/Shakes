// The menu «Resaltar» (UNI-08): the marks that the text shows, for each workspace. A mark that is off is not calculated.
// Test: node src/resaltar.test.ts
import { ESPACIOS, type Espacio } from "./espacios.ts";

export const MARCAS = ["ortografia", "gramatica", "estilo", "repeticiones", "muletillas", "fichas", "comentarios", "metrica", "ocultos"] as const; // also the names in `decorar`
export type Marca = (typeof MARCAS)[number];
export type Resaltar = Record<Espacio, Marca[]>;
// The marks that a tool makes. The others are of the app.
export const MARCA_DE: Partial<Record<Marca, string>> = { fichas: "fichas-auto" };

const cada = (f: (e: Espacio) => Marca[]) => Object.fromEntries(ESPACIOS.map((e) => [e, f(e)])) as Resaltar;
// To write, only the spelling, and the syllables of a poem. To consult and to review, all of them, but not the hidden characters: they are for a moment.
export const INICIAL: Resaltar = cada((e) => (e === "draft" ? ["ortografia", "metrica"] : e === "focus" ? ["ortografia"] : MARCAS.filter((m) => m !== "ocultos")));

export const marcasDe = (r: Resaltar, e: Espacio | null): Marca[] => r[e ?? "draft"];
export const poner = (r: Resaltar, espacios: readonly Espacio[], marcas: readonly Marca[], on: boolean): Resaltar =>
  cada((e) => (espacios.includes(e) ? MARCAS.filter((m) => (marcas.includes(m) ? on : r[e].includes(m))) : r[e]));

// The settings from before 3.0 had one switch for all the marks (`quiet`), a list (`ocultar`) and the spelling (`spell`). What was off stays off.
interface Viejos { resaltar?: Partial<Resaltar>; quiet?: boolean; ocultar?: string[]; spell?: boolean }
const VIEJAS: Record<string, Marca[]> = { repe: ["repeticiones"], muleti: ["muletillas"], lint: ["gramatica", "estilo"] };
export function leerResaltar({ resaltar, quiet, ocultar, spell }: Viejos): Resaltar {
  if (resaltar) return cada((e) => MARCAS.filter((m) => (resaltar[e] ?? INICIAL[e]).includes(m)));
  if (quiet) return poner(INICIAL, ESPACIOS, MARCAS.filter((m) => m !== "comentarios"), false); // it never hid the comments
  return poner(INICIAL, ESPACIOS, [...(ocultar ?? []).flatMap((k) => VIEJAS[k] ?? []), ...(spell === false ? ["ortografia" as const] : [])], false);
}
