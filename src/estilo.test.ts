// Ejecutar: node src/estilo.test.ts
import assert from "node:assert/strict";
import { anadirTermino, comoFichas, leerTerminos, quitarTermino } from "./estilo.ts";

assert.deepEqual(leerTerminos(undefined), []);
assert.deepEqual(leerTerminos({ estilo: [null, { texto: "x", tipo: "otro" }, { id: "1", texto: "Qéntar", tipo: "inventado" }] }).map((x) => x.texto), ["Qéntar"]);
let ts = anadirTermino([], "  Qéntar ", "inventado", "1");
assert.deepEqual(ts, [{ id: "1", texto: "Qéntar", tipo: "inventado" }]);
assert.equal(anadirTermino(ts, "qéntar", "nombre"), ts, "repetido (sin mayúsculas): sin cambio");
assert.equal(anadirTermino(ts, "  ", "nombre"), ts, "vacío: sin cambio");
assert.equal(comoFichas(ts)[0].name, "Qéntar");
assert.deepEqual(quitarTermino(ts, "1"), []);
console.log("estilo ok");
