// The page of each type of work (block 13). A type that is not here uses only the common pages. Pure.
import type { Formato } from "../tree.ts";

export const PAGINAS = ["argumento", "correspondencia", "convocatoria"] as const;
export type PaginaForma = (typeof PAGINAS)[number];
const DE: Partial<Record<Formato, PaginaForma>> = { essay: "argumento", article: "argumento", letters: "correspondencia", short: "convocatoria" };
export const paginaDe = (f: Formato | undefined) => (f ? DE[f] : undefined);
