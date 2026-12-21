// Ejecutar: node src/reglas.test.ts
import assert from "node:assert/strict";
import { fijarSaber, leerHistoria, marcar, nuevaTrama, nuevoAcontecimiento, nuevoBeat, vacia } from "./relato.ts";
import { analizar, casiIgual, numero, vigentes } from "./reglas.ts";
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

// CON-002: nombres casi iguales; los de otra ficha, las palabras comunes y la hoja de estilo no cuentan
assert.ok(casiIgual("Matteo", "Mateo") && casiIgual("Tomas", "Tomás") && casiIgual("Brnuo", "Bruno") && casiIgual("Irena", "Irene"));
assert.ok(!casiIgual("Mateo", "Mateo") && !casiIgual("Ana", "Ada") && !casiIgual("Marta", "Mario"));
const gente = [{ ...ficha("m"), name: "Mateo" }, { ...ficha("r"), name: "Rosas" }, { ...ficha("t"), name: "Marisa" }, { ...ficha("u"), name: "Marina" }];
const con = (html: string, c = gente, ts: string[] = []) => analizar(libro(cap("e1", { content: html })), c, vacia(), ts);
assert.deepEqual(con("<p>Matteo llegó. Mateo no.</p>").map((x) => x.regla), ["CON-002"]);
assert.equal(con("<p>Matteo llegó.</p>", gente, ["Matteo"]).length, 0, "en la hoja de estilo: buena");
assert.equal(con("<p>Marisa y Marina son dos.</p>").length, 0, "dos fichas distintas");
assert.equal(con("<p>Cosas raras. Otras cosas. Rosas.</p>").length, 0, "una palabra común con mayúscula inicial no es un nombre");

// CON-005: un objeto en dos sitios el mismo día
const objetos = [ficha("daga", "object"), ficha("faro", "place"), ficha("puerto", "place")];
r = analizar(libro(cap("e1", { date: "2026-01-01", escena: { presentes: ["daga"], lugar: "faro" } }), cap("e2", { date: "2026-01-01", escena: { presentes: ["daga"], lugar: "puerto" } })), objetos, vacia());
assert.deepEqual(r.map((x) => x.regla), ["CON-005"]);

// CON-006: edad
const irene = [{ ...ficha("i"), name: "Irene", age: "43" }];
assert.deepEqual(con("<p>Irene tenía 34 años.</p>", irene).map((x) => x.regla), ["CON-006"]);
assert.equal(con("<p>Irene tenía 43 años. Bruno tenía 34 años.</p>", irene).length, 0);
assert.equal(analizar(libro(cap("e1", { date: "1990-01-01", content: "<p>Irene tenía 34 años.</p>" }), cap("e2", { date: "2000-01-01" })), irene, vacia()).length, 0, "la historia abarca diez años");
// CON-006: edades en letra
for (const [s, n] of Object.entries({ cero: 0, uno: 1, dos: 2, diecinueve: 19, veinte: 20, "veintitrés": 23, "veintiún": 21, "treinta y cuatro": 34, cien: 100, "ciento dos": 102, "thirty-four": 34, nineteen: 19, "one hundred and two": 102, "87": 87 })) assert.equal(numero(s), n, s);
const edad = (t: string, age = "43") => con(`<p>${t}</p>`, [{ ...ficha("i"), name: "Irene", age }]).filter((x) => x.regla === "CON-006").length;
for (const t of ["Irene tenía treinta y cuatro años.", "Irene tenía ya treinta y cuatro años de edad.", "Irene cumplió veintidós años.", "Irene, de treinta años, calló.", "Irene was thirty-four years old.", "Irene, aged thirty-four, left."]) assert.equal(edad(t), 1, t);
for (const t of ["Irene tenía cuarenta y tres años.", "Irene was forty-three years old.", "Irene, aged forty-three, left.", "Irene tenía unos treinta años.", "Irene tenía treinta y tantos años.", "Irene tiene veinte años de experiencia.", "Irene tiene dos hermanos.", "Irene was one of them."]) assert.equal(edad(t), 0, t);
assert.equal(edad("Irene tenía 34 años.", "cuarenta y tres"), 1, "la ficha también puede llevar la edad en letra");
assert.equal(edad("Irene tenía 43 años.", "Cuarenta y tres años"), 0);
console.log("reglas ok");
