// Ejecutar: node src/escena.test.ts
import assert from "node:assert/strict";
import { cambiar, huerfanas, limpiar } from "./escena.ts";

assert.equal(limpiar({}), undefined);
assert.equal(limpiar({ pov: "", objetivo: "  ", presentes: [] }), undefined, "vacío = sin metadatos");
const a = cambiar(undefined, { pov: "c1", objetivo: "Llegar al faro" });
assert.deepEqual(a, { pov: "c1", objetivo: "Llegar al faro" });
assert.deepEqual(cambiar(a, { presentes: ["c1", "c2", "c1"] })?.presentes, ["c1", "c2"], "sin repetidos");
assert.equal(cambiar(cambiar(a, { pov: "" }), { objetivo: "" }), undefined, "al vaciar todo desaparece");
assert.deepEqual(huerfanas({ pov: "c1", lugar: "l9", presentes: ["c2", "c1"] }, new Set(["c1", "c2"])), ["l9"]);
assert.deepEqual(huerfanas(undefined, new Set()), []);
console.log("escena ok");
