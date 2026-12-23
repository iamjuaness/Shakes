// The types of cards that the user makes, and the search in the cards (FIC-01). The types are in `project.ext.fichas`.
// The four types of the app stay. A `TipoFicha` with the id of one of them only adds fields to it.
// Test: node src/fichas.test.ts
import { CARD_TYPES, CHAR_LONG, CHAR_SHORT, type Card, type CardType, type Project } from "./tree.ts";

export const CLASES = ["texto", "largo", "opciones", "ficha"] as const;
export interface Campo { id: string; nombre: string; tipo: (typeof CLASES)[number]; opciones?: string[]; oculto?: true } // oculto: the user deleted the field, and its values are still in the cards
export interface TipoFicha { id: string; nombre: string; base?: CardType; campos: Campo[] }

const objeto = (x: unknown): x is Record<string, any> => !!x && typeof x === "object" && !Array.isArray(x);
export const esBase = (id: string): id is CardType => (CARD_TYPES as readonly string[]).includes(id);
// Tolerant read: what is damaged is not on the screen, and it never stops the app.
export function leerTipos(ext: Record<string, any> | undefined): TipoFicha[] {
  const lista: unknown = ext?.fichas?.tipos;
  return (Array.isArray(lista) ? lista : []).filter((x) => objeto(x) && typeof x.id === "string" && typeof x.nombre === "string").map((x) => ({
    ...x, campos: (Array.isArray(x.campos) ? x.campos : []).filter((c: unknown) => objeto(c) && typeof c.id === "string" && typeof c.nombre === "string").map((c: any) => ({ ...c, tipo: CLASES.includes(c.tipo) ? c.tipo : "texto" })),
  })) as TipoFicha[];
}

// The id of the type of a card: its own type, or the one of the app if that type is not there now.
export const idTipo = (c: Pick<Card, "type" | "tipo">, tipos: TipoFicha[]) => (c.tipo && tipos.some((x) => x.id === c.tipo) ? c.tipo : c.type);
export const camposDe = (id: string, tipos: TipoFicha[]): Campo[] => tipos.find((x) => x.id === id)?.campos ?? [];
// The fields with a value, for a page that only reads the card. A field of the type «card» gives the name of that card.
export const valoresDe = (c: Card, tipos: TipoFicha[], cards: Card[]): [string, string][] => camposDe(idTipo(c, tipos), tipos).flatMap((x) => {
  const v = c.campos?.[x.id] ?? "", s = x.tipo === "ficha" ? cards.find((y) => y.id === v)?.name ?? "" : v;
  return x.oculto || !s.trim() ? [] : [[x.nombre, s] as [string, string]];
});

// ---------- Changes to the types ----------
const conTipos = (p: Project, tipos: TipoFicha[], cards = p.cards): Project => ({ ...p, cards, ext: { ...p.ext, fichas: { ...p.ext?.fichas, tipos } } });
const nuevoId = () => crypto.randomUUID();
export function crearTipo(p: Project, nombre: string, base: CardType): [Project, string] {
  const id = nuevoId();
  return [conTipos(p, [...leerTipos(p.ext), { id, nombre: nombre.trim(), base, campos: [] }]), id];
}
// A type of the app has no record until it gets its first field.
const editar = (p: Project, id: string, f: (x: TipoFicha) => TipoFicha): Project => {
  const tipos = leerTipos(p.ext);
  return conTipos(p, tipos.some((x) => x.id === id) ? tipos.map((x) => (x.id === id ? f(x) : x)) : [...tipos, f({ id, nombre: id, campos: [] })]);
};
export const cambiarTipo = (p: Project, id: string, patch: Partial<Pick<TipoFicha, "nombre">>) => editar(p, id, (x) => ({ ...x, ...patch }));
export const anadirCampo = (p: Project, id: string, c: Omit<Campo, "id">) => editar(p, id, (x) => ({ ...x, campos: [...x.campos, { id: nuevoId(), ...c }] }));
export const cambiarCampo = (p: Project, id: string, campo: string, patch: Partial<Omit<Campo, "id">>) => editar(p, id, (x) => ({ ...x, campos: x.campos.map((c) => (c.id === campo ? { ...c, ...patch } : c)) }));
export const usosDe = (p: Project, campo: string) => p.cards.filter((c) => c.campos?.[campo]?.trim()).length;
export const usosTipo = (p: Project, id: string) => p.cards.filter((c) => c.tipo === id).length;
// The first time, a field with values is only hidden. `borrar`: the user said yes, and the values go away with the field.
export function quitarCampo(p: Project, id: string, campo: string, borrar = false): Project {
  if (!borrar && usosDe(p, campo)) return cambiarCampo(p, id, campo, { oculto: true });
  const cards = p.cards.map((c) => { if (c.campos?.[campo] === undefined) return c; const { [campo]: _, ...campos } = c.campos; return { ...c, campos }; });
  return editar({ ...p, cards }, id, (x) => ({ ...x, campos: x.campos.filter((c) => c.id !== campo) }));
}
// Only a type that no card uses goes away.
export const quitarTipo = (p: Project, id: string): Project => (usosTipo(p, id) ? p : conTipos(p, leerTipos(p.ext).filter((x) => x.id !== id)));

// ---------- Tags and search ----------
export const leerEtiquetas = (s: string): string[] => [...new Map(s.split(",").map((x) => x.trim().replace(/^#/, "")).filter(Boolean).map((x) => [x.toLowerCase(), x] as const)).values()];
const plano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
// All the words of `q` must be in the card, in any place: name, nicknames, tags or content. Accents and capitals do not count.
export function buscarFichas(cards: Card[], q: string): Card[] {
  const palabras = plano(q).split(/\s+/).filter(Boolean);
  if (!palabras.length) return cards;
  return cards.filter((c) => {
    const texto = plano([c.name, c.alias, ...(c.etiquetas ?? []), c.notes, ...[...CHAR_SHORT, ...CHAR_LONG].map((k) => c[k]), ...Object.values(c.campos ?? {})].filter(Boolean).join("\n"));
    return palabras.every((w) => texto.includes(w));
  });
}
