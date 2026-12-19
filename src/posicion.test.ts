// Ejecutar: node src/posicion.test.ts
import assert from "node:assert/strict";
import { ajustar, claveDePosicion, posicionValida } from "./posicion.ts";

assert.deepEqual(ajustar({ from: 5, to: 9 }, 100), { from: 5, to: 9 });
assert.deepEqual(ajustar({ from: 500, to: 900 }, 100), { from: 99, to: 99 }, "el texto se acortó: al final");
assert.equal(ajustar(undefined, 100), null);
assert.equal(ajustar({ from: "a" as any, to: 1 }, 100), null, "dañado: nada");
assert.deepEqual(ajustar({ from: 0, to: 0 }, 1), { from: 1, to: 1 }, "documento vacío");
assert.equal(claveDePosicion("abc"), "pos:abc");
assert.deepEqual(posicionValida(null), { cursor: {} });
assert.deepEqual(posicionValida({ cursor: { a: { from: 1, to: 1 } }, espacio: "research" }), { cursor: { a: { from: 1, to: 1 } }, espacio: "research" });
console.log("posicion ok");
