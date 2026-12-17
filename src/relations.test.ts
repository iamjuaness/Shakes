import assert from "node:assert/strict";
import { desenlazar, enlazar, inversa, reciprocar } from "./relations.ts";
import type { Card } from "./tree.ts";

const c = (id: string, sex?: "f" | "m", links: Card["links"] = []): Card => ({ id, type: "character", name: id, notes: "", sex, links });
assert.equal(inversa("amiga de"), "amigo/a de");
assert.equal(inversa("novio de", "f"), "novia de");
assert.equal(inversa("padre de", "f"), "hija de");
assert.equal(inversa("hijo/a de", "m"), "padre de");
assert.equal(inversa("father of", "f"), "daughter of");
assert.equal(inversa("vive en"), null);

let cs = enlazar([c("A", "m"), c("B", "f")], "A", "B", "padre de");
assert.deepEqual(cs[1].links, [{ to: "A", label: "hija de" }]);
assert.equal(enlazar(cs, "A", "B", "padre de")[0].links!.length, 1, "no duplica");
cs = desenlazar(cs, "A", 0);
assert.equal(cs[0].links!.length + cs[1].links!.length, 0);
cs = enlazar([c("X"), c("Y")], "X", "Y", "vive en");
assert.equal(cs[1].links!.length, 0, "etiqueta libre: sin inversa");
// datos antiguos
const viejo = reciprocar([c("A", "m", [{ to: "B", label: "novio de" }]), c("B", "f")]);
assert.deepEqual(viejo[1].links, [{ to: "A", label: "novia de" }]);
console.log("relations OK");
