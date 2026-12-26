import assert from "node:assert/strict";
import { ESPACIOS } from "./espacios.ts";
import { INICIAL, MARCAS, leerResaltar, marcasDe, poner } from "./resaltar.ts";

assert.deepEqual(leerResaltar({}), INICIAL);
assert.deepEqual(marcasDe(INICIAL, "draft"), ["ortografia", "metrica"], "en Borrador solo la ortografía, y las sílabas de un poema");
assert.deepEqual(marcasDe(INICIAL, "focus"), ["ortografia"]);
assert.deepEqual(marcasDe(INICIAL, null), ["ortografia", "metrica"], "la vista continua es como Borrador");
assert.deepEqual(marcasDe(INICIAL, "research"), MARCAS.filter((m) => m !== "ocultos"), "the hidden characters are only for a moment");
const uno = poner(INICIAL, ["draft"], ["estilo"], true);
assert.deepEqual([uno.draft, uno.focus], [["ortografia", "estilo", "metrica"], ["ortografia"]], "cada espacio tiene lo suyo");
assert.deepEqual(poner(uno, ["draft"], ["estilo"], false), INICIAL);
// What the user had off before 3.0 stays off
assert.deepEqual(ESPACIOS.map((e) => leerResaltar({ quiet: true })[e]), ESPACIOS.map((e) => INICIAL[e].filter((m) => m === "comentarios")));
const antes = leerResaltar({ ocultar: ["repe", "lint", "otra"], spell: false });
assert.deepEqual([antes.draft, antes.review], [["metrica"], ["muletillas", "fichas", "comentarios", "metrica"]]);
assert.deepEqual(leerResaltar({ resaltar: { draft: ["estilo", "rara" as never] }, quiet: true }), { ...INICIAL, draft: ["estilo"] }, "lo guardado manda, sin marcas que no existen");
console.log("resaltar ok");
