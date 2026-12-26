// Run: node src/decisiones.test.ts
import assert from "node:assert/strict";
import { TOPE, conDecisiones, csv, decision, filtrar, leerHistorial, type Decision } from "./decisiones.ts";
import type { Grupo } from "./registro.ts";
import { newProject } from "./tree.ts";

const g = (x: Partial<Grupo>): Grupo => ({ ids: ["a"], autor: "Eva", fecha: "", antes: "", despues: "", previo: "", siguiente: "", lugares: [[1, 2]], ...x });
const cap = { id: "c1", title: "El faro" };
const uno = decision(g({ antes: "camión", despues: "tren", de: "v1" }), cap, true, "2026-12-23T10:00:00Z"), dos = decision(g({ antes: "sol", autor: "Ana" }), cap, false, "2026-12-23T11:00:00Z");
assert.deepEqual({ ...uno, id: "" }, { id: "", fecha: "2026-12-23T10:00:00Z", cap: "c1", titulo: "El faro", autor: "Eva", antes: "camión", despues: "tren", resultado: "aceptado", de: "v1" });
assert.equal(decision(g({ antes: "x".repeat(5000) }), cap, true, "").antes.length, 1000);

const p = conDecisiones(newProject("book", "x"), [uno, dos]);
assert.deepEqual(leerHistorial(p.ext), [uno, dos]);
assert.equal(conDecisiones(p, []), p);
assert.deepEqual(leerHistorial({ decisiones: [null, { id: 3 }, uno] }), [uno]);
assert.deepEqual(leerHistorial({ decisiones: "x" }), []);
// The oldest go away
const muchas: Decision[] = Array.from({ length: TOPE }, (_, i) => ({ ...uno, id: String(i) })), lleno = leerHistorial(conDecisiones(p, muchas).ext);
assert.ok(lleno.length === TOPE && lleno[0].id === "0" && lleno[TOPE - 1].id === String(TOPE - 1));

const todo = { texto: "", resultado: "" as const, autor: null };
assert.deepEqual(filtrar([uno, dos], todo), [dos, uno], "las nuevas, primero");
assert.deepEqual(filtrar([uno, dos], { ...todo, texto: " CAMION " }), [uno]);
assert.deepEqual(filtrar([uno, dos], { ...todo, texto: "faro", resultado: "rechazado" }), [dos]);
assert.deepEqual(filtrar([uno, dos], { ...todo, autor: "Eva" }), [uno]);

assert.equal(csv(["A", "B"], [['dijo "sí", luego', "=1+1"], ["a\nb", "—Hola"]]), '\ufeffA,B\r\n"dijo ""sí"", luego",\'=1+1\r\n"a\nb",—Hola\r\n');
console.log("decisiones ok");
