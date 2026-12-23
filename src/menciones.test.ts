// Ejecutar: node src/menciones.test.ts
import assert from "node:assert/strict";
import { clave, decidir, menciones } from "./menciones.ts";
import type { Card, Node } from "./tree.ts";

const esc = (content: string): Node => ({ id: "e1", kind: "chapter", title: "C", content, children: [] });
const f = (id: string, name: string, alias = ""): Card => ({ id, type: "character", name, alias, notes: "" });
const cards = [f("a", "Ana Ruiz", "Ana"), f("b", "Ana Soler", "Ana"), f("c", "Marco")];

const m = menciones(esc("<p>Marco habló con Ana.</p>"), cards);
assert.deepEqual(m.map((x) => [x.card.id, x.ambigua]), [["a", true], ["b", true], ["c", false]], "Ana es de dos fichas: ambigua");
assert.deepEqual(m[2].conCon, []);

const d1 = decidir({}, "e1", "a", "si");
const d2 = decidir(d1, "e1", "b", "no");
const r = menciones(esc("<p>Ana llegó.</p>"), cards, d2);
assert.deepEqual(r.map((x) => [x.card.id, x.ambigua]), [["a", false]], "confirmada sale sin ambigüedad; descartada no sale");
assert.equal(clave("e1", "a"), "e1|a");
assert.deepEqual(menciones(esc("<p>Nadie.</p>"), cards), []);
// REN-02: the same chapter, cards and decisions give the same array; a change in one of them does not.
{
  const e = esc("<p>Marco y Ana.</p>"), a = menciones(e, cards);
  assert.equal(menciones(e, cards), a);
  assert.equal(menciones(e, [cards[2]]).length, 1);
  assert.deepEqual(menciones(e, cards, d2).map((x) => x.card.id), ["a", "c"]);
}
console.log("menciones ok");
