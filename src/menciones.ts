// Menciones de fichas en una escena (STO-02, spec 15.2). Se detectan por nombre y alias; el resultado se guarda por id de ficha.
// Si un nombre o alias lo comparten dos fichas, la mención es ambigua y no cuenta hasta que el escritor la confirma o la descarta.
// Decisiones en `project.ext.menciones`, clave «escena|ficha». Test: node src/menciones.test.ts
import { mentions, namesOf } from "./tree.ts";
import type { Card, Node } from "./tree.ts";

export type Decisiones = Record<string, "si" | "no">;
export interface Mencion { card: Card; ambigua: boolean; conCon: Card[] } // conCon: otras fichas con las que comparte un nombre

export const clave = (escenaId: string, fichaId: string) => `${escenaId}|${fichaId}`;
export const leerDecisiones = (ext: Record<string, any> | undefined): Decisiones => (ext?.menciones && typeof ext.menciones === "object" ? ext.menciones : {});

const norm = (s: string) => s.toLocaleLowerCase();

// Menciones detectadas, ya resueltas: las descartadas («no») no salen; las ambiguas sin decidir salen con `ambigua`.
export function menciones(escena: Node, cards: Card[], dec: Decisiones = {}): Mencion[] {
  const out: Mencion[] = [];
  for (const card of cards) {
    const d = dec[clave(escena.id, card.id)];
    if (d === "no" || !mentions(escena, card.name, card.alias).length) continue;
    const mios = new Set(namesOf(card).map(norm));
    const conCon = cards.filter((o) => o.id !== card.id && namesOf(o).some((n) => mios.has(norm(n))));
    out.push({ card, conCon, ambigua: d !== "si" && conCon.length > 0 });
  }
  return out;
}

export const decidir = (dec: Decisiones, escenaId: string, fichaId: string, v: "si" | "no"): Decisiones => ({ ...dec, [clave(escenaId, fichaId)]: v });
