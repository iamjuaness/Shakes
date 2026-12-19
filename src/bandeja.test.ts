// Ejecutar: node src/bandeja.test.ts
import assert from "node:assert/strict";
import { anadirIdea, leerIdeas, quitarIdea } from "./bandeja.ts";

const a = anadirIdea([], "  ¿Y si el faro es de ella?  ", new Date("2026-01-01T10:00:00Z"), "1");
assert.deepEqual(a, [{ id: "1", texto: "¿Y si el faro es de ella?", en: "2026-01-01T10:00:00.000Z" }]);
assert.equal(anadirIdea(a, "   "), a, "vacío no cambia nada");
const b = anadirIdea(a, "otra", new Date(), "2");
assert.deepEqual(b.map((i) => i.id), ["2", "1"], "la nueva va primero");
assert.deepEqual(quitarIdea(b, "2").map((i) => i.id), ["1"]);
assert.deepEqual(leerIdeas(undefined), []);
assert.deepEqual(leerIdeas({ ideas: "roto" }), []);
assert.equal(leerIdeas({ ideas: [{ id: "x", texto: "ok", en: "" }, null, { texto: 3 }] }).length, 1, "ignora lo dañado");
console.log("ideas ok");
