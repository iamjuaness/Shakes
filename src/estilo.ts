// Hoja de estilo (EDT-01): nombres, apodos y términos inventados que la obra usa a propósito. El corrector los da por buenos.
// Viven en `project.ext.estilo`. Test: node src/estilo.test.ts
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
export const quitarTermino = (ts: Termino[], id: string): Termino[] => ts.filter((x) => x.id !== id);

// El corrector ya sabe ignorar los nombres de las fichas: los términos se le pasan con el mismo formato.
export const comoFichas = (ts: Termino[]): Card[] => ts.map((x) => ({ id: x.id, type: "object", name: x.texto, notes: "" }));
