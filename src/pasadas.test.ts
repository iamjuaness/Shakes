// Ejecutar: node src/pasadas.test.ts
import assert from "node:assert/strict";
import { REGLAS, alternar, anadirGrafia, ignorar, leerEditorial, pasar } from "./pasadas.ts";
import type { Node } from "./tree.ts";

const cap = (id: string, content: string): Node => ({ id, kind: "chapter", title: id, content, children: [] });
const libro = (...h: Node[]): Node => ({ id: "b", kind: "book", title: "L", children: h });
const vacio = leerEditorial(undefined);
assert.deepEqual(leerEditorial({ editorial: { ignorados: 3, gravedad: { x: "enorme" }, grafias: [null, { id: "1", de: "" }] } }), vacio, "lectura tolerante");
assert.equal(new Set(REGLAS.map((r) => r.id)).size, REGLAS.length, "ids únicos");

// Cada pasada mira solo lo suyo
const largo = "Este es un párrafo suficientemente largo como para que nadie lo escriba dos veces igual sin querer, y sin embargo aquí está otra vez.";
const b = libro(cap("a", `<p>Caminó lentamente. Quizás volvió.</p><p>${largo}</p>`), cap("c", `<p>${largo}</p>`), cap("v", ""));
assert.deepEqual(pasar(b, "estructura", vacio).map((h) => [h.regla, h.escenaId]).sort(), [["ED-REPETIDO", "c"], ["ED-VACIO", "v"]]);
const estilo = pasar(b, "estilo", vacio);
assert.ok(estilo.some((h) => h.regla === "ED-ADVERBIO" && h.cita === "lentamente"));

// Ignorar: sobrevive a cambios en otra parte del texto y caduca con otra versión de la regla
const cfg = ignorar(vacio, estilo.find((x) => x.cita === "lentamente")!.clave);
const movido = libro(cap("a", "<p>Nuevo comienzo.</p><p>Caminó lentamente.</p>"));
assert.equal(pasar(movido, "estilo", cfg).length, 0);
const r = REGLAS.find((x) => x.id === "ED-ADVERBIO")!;
r.version++;
assert.equal(pasar(movido, "estilo", cfg).length, 1, "regla nueva: se vuelve a mostrar");
r.version--;

// Apagar una regla, gravedad propia, grafías del proyecto y otro idioma
assert.equal(pasar(movido, "estilo", alternar(vacio, "ED-ADVERBIO")).length, 0);
assert.equal(pasar(movido, "estilo", { ...vacio, gravedad: { "ED-ADVERBIO": "alta" } })[0].gravedad, "alta");
const g = pasar(b, "correccion", anadirGrafia(vacio, "quizás", "quizá")).filter((x) => x.regla === "ED-GRAFIA");
assert.deepEqual(g.map((x) => [x.cita, x.sug]), [["Quizás", ["quizá"]]]);
assert.equal(pasar(movido, "estilo", vacio, { lang: "en" }).length, 0, "las reglas de español no se aplican a otro idioma");
assert.ok(pasar(b, "estilo", vacio, { capitulos: [b.children[1]] }).every((x) => x.escenaId === "c"), "solo el capítulo pedido");
console.log("pasadas ok");
