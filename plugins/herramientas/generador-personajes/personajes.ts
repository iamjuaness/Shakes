// Puro: generador infinito de personajes. Se puede dejar todo al azar o fijar lo que el autor necesite (papel, género,
// edad, oficio, cultura…), y se pueden crear grupos con sus relaciones: una familia, una pareja o una banda.
// Usa el motor del Taller creativo. Test: node plugins/herramientas/generadores.test.ts
import { enlazar } from "../../../src/relations.ts";
import type { Card } from "../../../src/tree.ts";
import { personaje, oficioEs, type Ctx } from "../taller-creativo/crear.ts";
import type { Rol } from "../taller-creativo/datos.ts";
import type { Genero } from "../../../src/comun/nombres.ts";

type Rnd = () => number;
export interface Pedido { rol?: Rol; sexo?: Genero; edadMin?: number; edadMax?: number; oficio?: string; nombre?: string }
export interface Hecho { card: Card; preguntas: string[] }
const rr = (c: Ctx): Rnd => c.rnd ?? Math.random;
const entre = (a: number, b: number, r: Rnd) => a + Math.floor(r() * (Math.max(a, b) - a + 1));

// Un personaje que cumple el pedido. Lo que falta lo pone el azar.
export function generar(c: Ctx, p: Pedido = {}): Hecho {
  const r = rr(c);
  const h = personaje(c, p.rol ?? "secundario", p.sexo ?? "x");
  const card = { ...h.card };
  const g = card.sex ?? "m";
  if (p.edadMin !== undefined || p.edadMax !== undefined) card.age = String(entre(p.edadMin ?? 5, p.edadMax ?? 90, r));
  if (p.oficio?.trim()) card.job = c.en ? p.oficio.trim() : oficioEs(p.oficio.trim(), g);
  if (p.nombre?.trim()) { card.name = p.nombre.trim(); delete card.alias; }
  return { card, preguntas: h.preguntas };
}

// Apellidos que comparte una familia: lo que sigue al nombre de pila en el nombre completo (si hay).
const apellidos = (card: Card) => { const n = card.alias ?? card.name.split(" ")[0]; return card.name.startsWith(n + " ") ? card.name.slice(n.length + 1) : ""; };
const conApellidos = (card: Card, ap: string): Card => {
  const n = card.alias ?? card.name.split(" ")[0];
  return ap ? { ...card, name: `${n} ${ap}`, alias: n } : card;
};

export type Grupo = "familia" | "pareja" | "banda";
// Un grupo de personajes con relaciones en los dos sentidos (A padre de B, B hija de A…).
export function crearGrupo(c: Ctx, tipo: Grupo, n: number, p: Pedido = {}): Card[] {
  const r = rr(c);
  const base = (q: Pedido) => generar(c, q).card;
  let cards: Card[] = [];
  let links: [number, number, string][] = [];
  const en = c.en;
  if (tipo === "pareja") {
    cards = [base({ ...p, rol: p.rol ?? "protagonista" }), base({ rol: "amor", edadMin: 20, edadMax: 50 })];
    links = [[0, 1, en ? "partner of" : "pareja de"]];
  } else if (tipo === "familia") {
    const hijos = Math.max(1, Math.min(6, n - 2));
    const padre = base({ sexo: "m", edadMin: 38, edadMax: 62 }), madre = base({ sexo: "f", edadMin: 36, edadMax: 60 });
    const ap = apellidos(padre);
    cards = [padre, ap ? conApellidos(madre, ap) : madre];
    links.push([0, 1, en ? "husband of" : "esposo de"]);
    for (let i = 0; i < hijos; i++) {
      const edad = entre(5, Math.max(6, Math.min(Number(padre.age), Number(madre.age)) - 20), r);
      const hijo = conApellidos(base({ edadMin: edad, edadMax: edad, rol: i ? "secundario" : "protagonista" }), ap);
      cards.push(hijo);
      links.push([0, i + 2, en ? "father of" : "padre de"], [1, i + 2, en ? "mother of" : "madre de"]);
      if (i) links.push([2, i + 2, cards[2].sex === "f" ? (en ? "sister of" : "hermana de") : en ? "brother of" : "hermano de"]);
    }
  } else {
    const roles: Rol[] = ["protagonista", "aliado", "aliado", "rival", "embaucador", "mentor", "guardian"];
    cards = Array.from({ length: Math.max(2, Math.min(7, n)) }, (_, i) => base({ rol: roles[i % roles.length] }));
    for (let i = 1; i < cards.length; i++) links.push([0, i, en ? "companion of" : cards[0].sex === "f" ? "compañera de" : "compañero de"]);
  }
  for (const [a, b, label] of links) cards = enlazar(cards, cards[a].id, cards[b].id, label);
  return cards;
}
