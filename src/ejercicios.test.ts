// Ejecutar: node src/ejercicios.test.ts
import assert from "node:assert/strict";
import { ejercicio, grupoDe } from "./ejercicios.ts";

assert.equal(grupoDe("poetry"), "poesia");
assert.equal(grupoDe("theatre"), "guion");
assert.equal(grupoDe(undefined), "narrativa");
assert.equal(grupoDe("raro"), "narrativa", "formato desconocido: narrativa");
assert.match(ejercicio("poetry", "es", 0), /lugar/);
assert.notEqual(ejercicio("poetry", "es", 0), ejercicio("film", "es", 0), "cada formato tiene los suyos");
assert.match(ejercicio("novel", "en", 0.99, { conflicto: "la tormenta" }), /la tormenta/, "el último es el de la escena");
assert.doesNotMatch(ejercicio("novel", "es", 0.99), /«/, "sin datos de escena no hay ejercicios de escena");
assert.ok(ejercicio("novel", "es", 1)); // azar = 1 no se sale de la lista
console.log("ejercicios ok");
