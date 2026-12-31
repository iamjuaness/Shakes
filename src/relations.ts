// Puro: relaciones entre fichas. Una relación se guarda en las dos fichas: si A es amiga de B, B es amiga de A;
// si A es padre de B, B es hijo (o hija) de A. El género sale de `card.sex`; sin él se usa la forma neutra («hijo/a de»).
// Test: node src/relations.test.ts
import type { Card, Link } from "./tree.ts";

type Par = [string, string]; // [masculino, femenino]
interface Rel { es: Par; en: Par; inv?: { es: Par; en: Par } } // sin `inv`: la relación es simétrica
const S = (es: Par, en: Par): Rel => ({ es, en });
const I = (es: Par, en: Par, ies: Par, ien: Par): Rel => ({ es, en, inv: { es: ies, en: ien } });

export const RELACIONES: Rel[] = [
  S(["amigo", "amiga"], ["friend", "friend"]), S(["novio", "novia"], ["boyfriend", "girlfriend"]), S(["esposo", "esposa"], ["husband", "wife"]),
  S(["pareja", "pareja"], ["partner", "partner"]), S(["amante", "amante"], ["lover", "lover"]), S(["hermano", "hermana"], ["brother", "sister"]),
  S(["primo", "prima"], ["cousin", "cousin"]), S(["gemelo", "gemela"], ["twin", "twin"]), S(["rival", "rival"], ["rival", "rival"]),
  S(["enemigo", "enemiga"], ["enemy", "enemy"]), S(["aliado", "aliada"], ["ally", "ally"]), S(["compañero", "compañera"], ["companion", "companion"]),
  I(["padre", "madre"], ["father", "mother"], ["hijo", "hija"], ["son", "daughter"]),
  I(["abuelo", "abuela"], ["grandfather", "grandmother"], ["nieto", "nieta"], ["grandson", "granddaughter"]),
  I(["tío", "tía"], ["uncle", "aunt"], ["sobrino", "sobrina"], ["nephew", "niece"]),
  I(["padrino", "madrina"], ["godfather", "godmother"], ["ahijado", "ahijada"], ["godson", "goddaughter"]),
  I(["mentor", "mentora"], ["mentor", "mentor"], ["discípulo", "discípula"], ["disciple", "disciple"]),
  I(["maestro", "maestra"], ["master", "master"], ["aprendiz", "aprendiz"], ["apprentice", "apprentice"]),
  I(["jefe", "jefa"], ["boss", "boss"], ["empleado", "empleada"], ["employee", "employee"]),
  I(["tutor", "tutora"], ["guardian", "guardian"], ["pupilo", "pupila"], ["ward", "ward"]),
];

const neutra = ([m, f]: Par) => (m === f ? m : f.startsWith(m.slice(0, -1)) ? `${m}/${f.slice(-1)}` : `${m}/${f}`);
const pal = (p: Par, sex?: "f" | "m") => (sex === "f" ? p[1] : sex === "m" ? p[0] : neutra(p));
const de = (en: boolean) => (en ? "of" : "de");
const etiqueta = (p: Par, en: boolean, sex?: "f" | "m") => `${pal(p, sex)} ${de(en)}`;

// Opciones del selector de relaciones: la etiqueta de la ficha de origen (según su sexo) y su par.
export const opciones = (en: boolean, sex?: "f" | "m"): string[] => RELACIONES.map((r) => etiqueta(en ? r.en : r.es, en, sex));

// Etiqueta de la relación en la otra ficha: «padre de» -> «hijo de» (o «hija de» si `sexo` es "f"). null si no se conoce.
export function inversa(label: string, sexo?: "f" | "m"): string | null {
  const s = label.trim().toLowerCase();
  for (const r of RELACIONES) for (const en of [false, true]) {
    const a = en ? r.en : r.es, b = r.inv ? (en ? r.inv.en : r.inv.es) : a;
    const lado = (p: Par) => [p[0], p[1], neutra(p)].some((w) => s === `${w} ${de(en)}`);
    if (lado(a)) return etiqueta(b, en, sexo);
    if (r.inv && lado(b)) return etiqueta(a, en, sexo);
  }
  return null;
}

const mismo = (l: Link, to: string, label: string) => l.to === to && l.label.trim().toLowerCase() === label.trim().toLowerCase();
export const poner = (c: Card, to: string, label: string): Card => ((c.links ?? []).some((l) => mismo(l, to, label)) ? c : { ...c, links: [...(c.links ?? []), { to, label }] });

// Añade la relación en `a` y su inversa en `b`.
export function enlazar(cards: Card[], a: string, b: string, label: string): Card[] {
  const sb = cards.find((c) => c.id === b)?.sex, inv = inversa(label, sb);
  return cards.map((c) => (c.id === a ? poner(c, b, label) : c.id === b && inv ? poner(c, a, inv) : c));
}

// Quita la relación `i` de `a` y su inversa de la otra ficha.
export function desenlazar(cards: Card[], a: string, i: number): Card[] {
  const l = cards.find((c) => c.id === a)?.links?.[i];
  if (!l) return cards;
  const inv = inversa(l.label, cards.find((c) => c.id === l.to)?.sex);
  const neutro = inv && inversa(inv); // misma relación sin importar el género
  return cards.map((c) => c.id === a ? { ...c, links: c.links!.filter((_, j) => j !== i) }
    : c.id === l.to && neutro ? { ...c, links: (c.links ?? []).filter((x) => !(x.to === a && inversa(x.label) === neutro)) } : c);
}

// Proyectos antiguos: completa las relaciones que solo estaban en un lado. No toca las fichas que ya tienen algún vínculo de vuelta.
export function reciprocar(cards: Card[]): Card[] {
  let r = cards;
  for (const c of cards) for (const l of c.links ?? []) {
    const o = r.find((x) => x.id === l.to);
    if (!o || o.id === c.id || (o.links ?? []).some((x) => x.to === c.id)) continue;
    const inv = inversa(l.label, o.sex);
    if (inv) r = r.map((x) => (x.id === o.id ? poner(x, c.id, inv) : x));
  }
  return r;
}
