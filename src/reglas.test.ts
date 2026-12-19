// Ejecutar: node src/reglas.test.ts
import assert from "node:assert/strict";
import { fijarSaber, leerHistoria, marcar, nuevaTrama, nuevoAcontecimiento, nuevoBeat, vacia } from "./relato.ts";
import { analizar, vigentes } from "./reglas.ts";
import type { Card, Node } from "./tree.ts";

const cap = (id: string, extra: Partial<Node> = {}): Node => ({ id, kind: "chapter", title: id, content: "<p>x</p>", children: [], ...extra });
const libro = (...hijos: Node[]): Node => ({ id: "b", kind: "book", title: "L", children: hijos });
const ficha = (id: string, type: Card["type"] = "character"): Card => ({ id, type, name: id.toUpperCase(), notes: "" });
const cards = [ficha("ana"), ficha("faro", "place"), ficha("puerto", "place")];

// lectura tolerante
assert.deepEqual(leerHistoria(undefined), vacia());
assert.deepEqual(leerHistoria({ historia: { tramas: "roto", eventos: [null, 3] } }), vacia());

// CON-008 / CON-001: fichas borradas
let r = analizar(libro(cap("e1", { escena: { pov: "fantasma", lugar: "faro", presentes: ["ana", "otro"] } })), cards, vacia());
assert.deepEqual(r.map((x) => x.regla).sort(), ["CON-001", "CON-008"]);

// CON-003: dos lugares el mismo día
const dos = libro(cap("e1", { date: "2026-01-01", escena: { pov: "ana", lugar: "faro" } }), cap("e2", { date: "2026-01-01", escena: { presentes: ["ana"], lugar: "puerto" } }));
r = analizar(dos, cards, vacia());
assert.equal(r.filter((x) => x.regla === "CON-003").length, 1);
assert.match(r[0].mensaje, /^Posible inconsistencia/);
assert.equal(analizar(libro(cap("e1", { date: "2026-01-01", escena: { pov: "ana", lugar: "faro" } }), cap("e2", { date: "2026-01-02", escena: { pov: "ana", lugar: "puerto" } })), cards, vacia()).length, 0, "días distintos: sin hallazgo");

// CON-004: conoce antes del suceso
let h = vacia();
const ev = { ...nuevoAcontecimiento("El secreto"), escenaId: "e3" };
h = { ...h, eventos: [ev] };
h = fijarSaber(h, "ana", ev.id, "conoce", "e1");
r = analizar(libro(cap("e1"), cap("e2"), cap("e3")), cards, h);
assert.deepEqual(r.map((x) => x.regla), ["CON-004"]);
h = fijarSaber(h, "ana", ev.id, "conoce", "e3");
assert.equal(analizar(libro(cap("e1"), cap("e2"), cap("e3")), cards, h).length, 0, "después del suceso: bien");
assert.equal(fijarSaber(h, "ana", ev.id, "").conocimiento.length, 0, "vaciar quita el registro");

// CON-007: trama abierta sin actividad reciente
const t = { ...nuevaTrama("Venganza"), beats: [nuevoBeat("inicio", "e1")] };
const muchas = libro(...["e1", "e2", "e3", "e4", "e5", "e6", "e7"].map((i) => cap(i)));
r = analizar(muchas, cards, { ...vacia(), tramas: [t] });
assert.deepEqual(r.map((x) => x.regla), ["CON-007"]);
assert.equal(analizar(muchas, cards, { ...vacia(), tramas: [{ ...t, abierta: false }] }).length, 0, "cerrada: sin hallazgo");

// estados de los hallazgos
const clave = r[0].clave;
assert.equal(vigentes(r, marcar(vacia(), clave, "resuelto").hallazgos).length, 0);
assert.equal(vigentes(r, marcar(marcar(vacia(), clave, "resuelto"), clave, null).hallazgos).length, 1, "reabrir");
console.log("reglas ok");
