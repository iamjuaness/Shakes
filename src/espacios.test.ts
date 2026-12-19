// Ejecutar: node src/espacios.test.ts
import assert from "node:assert/strict";
import { ESPACIOS, espacioDe, preset } from "./espacios.ts";

for (const e of ESPACIOS) assert.equal(espacioDe(preset(e)), e, `${e}: lo que se aplica se reconoce`);
assert.equal(espacioDe({ tab: "cork", focus: false, vista: "normal" }), null, "otra pestaña: ningún espacio");
assert.equal(espacioDe({ tab: "book", focus: false, vista: "continua" }), null, "vista continua: ningún espacio");
assert.equal(espacioDe({ tab: "cork", focus: true, vista: "normal" }), "focus", "la concentración manda");
console.log("espacios ok");
