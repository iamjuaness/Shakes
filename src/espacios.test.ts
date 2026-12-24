// Ejecutar: node src/espacios.test.ts
import assert from "node:assert/strict";
import { ESPACIOS, espacioDe, preset } from "./espacios.ts";

for (const e of ESPACIOS) assert.equal(espacioDe(preset(e)), e, `${e}: lo que se aplica se reconoce`);
assert.equal(espacioDe({ tab: "editorial", focus: false, vista: "normal", panel: false }), "review");
assert.equal(espacioDe({ tab: "escaleta", focus: false, vista: "normal", panel: false }), null, "otra pestaña: ningún espacio");
assert.equal(espacioDe({ tab: "book", focus: false, vista: "continua", panel: false }), null, "vista continua: ningún espacio");
assert.equal(espacioDe({ tab: "escaleta", focus: true, vista: "normal", panel: true }), "focus", "la concentración manda");
console.log("espacios ok");
