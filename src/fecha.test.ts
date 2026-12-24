// Run: node src/fecha.test.ts
import assert from "node:assert/strict";
import { diaDe, diaSemana, diasDe, iso, leerFecha, orden, porFecha, sanearFecha, textoFecha, type Calendario } from "./fecha.ts";

assert.deepEqual([leerFecha("1810-05-25"), leerFecha("1810-05"), leerFecha(" 1810 "), leerFecha("-0044-03-15T09:30:00Z")], [{ año: 1810, mes: 5, dia: 25 }, { año: 1810, mes: 5 }, { año: 1810 }, { año: -44, mes: 3, dia: 15, hora: "09:30" }]);
for (const s of ["", "en primavera", "3", "2023-02-29", "2023-13-01", "2023-00-01", "25/05/1810", "2023-01-01T25:00"]) assert.equal(leerFecha(s), null, s);
for (const s of ["1810", "1810-05", "1810-05-25", "-0044-03-15T09:30"]) assert.equal(iso(leerFecha(s)!), s);

// The same days as `Date`, in all the years that it knows
assert.equal(orden({ año: 0 }), 0);
const cero = new Date(0).setUTCFullYear(0, 0, 1);
for (const [a, m, d] of [[-4000, 2, 28], [-1, 12, 31], [0, 2, 29], [1, 1, 1], [1582, 10, 15], [1900, 3, 1], [2000, 2, 29], [2024, 12, 31], [9999, 7, 4]])
  assert.equal(orden({ año: a, mes: m, dia: d }), (new Date(0).setUTCFullYear(a, m - 1, d) - cero) / 86_400_000, `${a}-${m}-${d}`);
assert.ok(orden({ año: -4_500_000 }) < orden({ año: -4_499_999 }));
assert.equal(orden({ año: 2000, hora: "12:00" }) - orden({ año: 2000 }), 0.5);
assert.deepEqual([diaSemana({ año: 2001, mes: 1, dia: 1 }), diaSemana({ año: 2026, mes: 12, dia: 23 }), diaSemana({ año: -1, mes: 1, dia: 1 })], [0, 2, (new Date(new Date(0).setUTCFullYear(-1, 0, 1)).getUTCDay() + 6) % 7]);

// A calendar of its own: 3 months of 10, 20 and 30 days, weeks of 4 days, no leap years
const c: Calendario = { nombre: "Luna", meses: [{ nombre: "Alba", dias: 10 }, { nombre: "Cenit", dias: 20 }, { nombre: "Ocaso", dias: 30 }], semana: ["Uno", "Dos", "Tres", "Cuatro"] };
assert.equal(orden({ año: 1 }, c), 60);
assert.equal(orden({ año: 1, mes: 3, dia: 2 }, c) - orden({ año: 1, mes: 2, dia: 20 }, c), 2);
assert.deepEqual([diasDe(4, 2, c), diasDe(4, 2), diasDe(1900, 2), diaSemana({ año: 0, mes: 1, dia: 6 }, c), diaSemana({ año: -1, mes: 3, dia: 30 }, c)], [20, 29, 28, 1, 3]);

const lista = [undefined, { año: 5 }, undefined, { año: 1, mes: 2 }, { año: 1 }].sort((a, b) => porFecha(a, b)); // `sort` puts undefined last without the function
assert.deepEqual(lista.slice(0, 3), [{ año: 1 }, { año: 1, mes: 2 }, { año: 5 }]);
assert.ok(porFecha(undefined, { año: 1 }) > 0 && porFecha(undefined, undefined) === 0);
assert.deepEqual([diaDe({ año: 1810, mes: 5 }), diaDe(undefined), diaDe({ año: 0, mes: 1, dia: 2, hora: "23:00" })], [undefined, undefined, 1]);

assert.equal(textoFecha({ año: 1810, mes: 5, dia: 25 }, "es"), "25 de mayo de 1810");
assert.equal(textoFecha({ año: 1810, mes: 5, dia: 25, hora: "14:30" }, "en"), "May 25, 1810, 14:30");
assert.equal(textoFecha({ año: -44, mes: 3 }, "es", { antes: "a. C.", despues: "d. C." }), "marzo de 44 a. C.");
assert.equal(textoFecha({ año: 7, mes: 2, dia: 3 }, "es", { calendario: c }), "3 de Cenit de 7");

const buena = { año: 1810, mes: 5 };
assert.equal(sanearFecha(buena), buena);
assert.deepEqual([sanearFecha({ año: 1810, mes: "x", dia: 3 }), sanearFecha({ año: "1810" }), sanearFecha("1810"), sanearFecha({ año: 1, hora: "99:00" })], [{ año: 1810 }, undefined, undefined, { año: 1 }]);
console.log("fecha ok");
