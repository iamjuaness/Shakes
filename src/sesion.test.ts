// Ejecutar: node src/sesion.test.ts
import assert from "node:assert/strict";
import { descansoDe, faseDe, leerSesiones, minutosDe, palabrasDe, terminar } from "./sesion.ts";

const s = { inicio: "2026-01-01T10:00:00.000Z", palabras0: 1000 };
assert.equal(minutosDe(s, new Date("2026-01-01T10:25:30Z")), 25);
assert.equal(minutosDe(s, new Date("2026-01-01T09:00:00Z")), 0, "reloj atrasado: no negativo");
assert.equal(palabrasDe(s, 1230), 230);
assert.equal(palabrasDe(s, 900), 0, "borrar no da negativos");
const { historial, registro } = terminar([], { ...s, meta: 500 }, new Date("2026-01-01T10:10:00Z"), 1100);
assert.deepEqual(registro, { inicio: s.inicio, fin: "2026-01-01T10:10:00.000Z", minutos: 10, palabras: 100, meta: 500 });
assert.equal(terminar([], s, new Date("2026-01-01T10:10:00Z"), 1100).registro.meta, undefined, "sin meta no hay campo");
assert.equal(terminar(Array(100).fill(registro), s, new Date(), 1000).historial.length, 100, "tope de historial");
assert.equal(historial[0], registro);
assert.deepEqual(leerSesiones({ sesiones: "roto" }), []);
assert.equal(leerSesiones({ sesiones: [registro, null, { inicio: 3 }] }).length, 1);
const a = (m: number, seg = 0) => new Date(Date.parse(s.inicio) + (m * 60 + seg) * 1000);
assert.deepEqual([0, 24, 25, 29, 30, 56].map((m) => faseDe(s, a(m)).descanso), [false, false, true, true, false, true]);
assert.deepEqual([faseDe(s, a(24, 59)).quedan, faseDe(s, a(31)).quedan], [1000, 24 * 60_000]);
assert.deepEqual([descansoDe(s, a(10)), descansoDe(s, a(25)), descansoDe(s, a(29, 30))], [0, 5, 1]);
assert.equal(faseDe(s, new Date("2026-01-01T09:00:00Z")).descanso, false, "reloj atrasado: se escribe");
console.log("sesion ok");
