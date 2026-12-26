// The words of a relation agree with the person who has it: «hermana de» is in the card of a woman. A child is 20 years younger than each parent.
import assert from "node:assert/strict";
import { crearGrupo } from "./personajes.ts";

const MUJER = /^(esposa|madre|hija|hermana|compañera) de$/, HOMBRE = /^(esposo|padre|hijo|hermano|compañero) de$/;
for (const grupo of ["familia", "banda"] as const) for (let i = 0; i < 40; i++) {
  const cards = crearGrupo({ genero: "realista", epoca: "actual", en: false, cards: [] }, grupo, 5);
  assert.equal(cards.length, 5);
  if (grupo === "familia") for (const hijo of cards.slice(2)) for (const p of cards.slice(0, 2)) assert.ok(Number(p.age) - Number(hijo.age) >= 20, `${p.age} and ${hijo.age}`);
  for (const c of cards) for (const l of c.links ?? []) assert.ok(!(c.sex === "f" ? HOMBRE : MUJER).test(l.label), `${c.name} (${c.sex}): ${l.label}`);
}
console.log("ok: relations of a group");
