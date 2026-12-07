// node plugins/herramientas/biblia-mundo/datos.test.ts — preguntas y datos de los plugins de mundo, en los dos idiomas
import assert from "node:assert/strict";
import { setLang } from "../../../src/i18n.ts";
import { AREAS } from "./datos.ts";
import { EMOCIONES, SENTIDOS } from "../emociones/datos.ts";

const es = AREAS();
setLang("en");
const en = AREAS();
setLang("es");
assert.equal(es.length, en.length);
es.forEach((a, i) => { assert.equal(a.id, en[i].id); assert.equal(a.preguntas.length, en[i].preguntas.length, a.id); assert.notEqual(a.titulo, en[i].titulo); });
assert.equal(new Set(es.map((a) => a.id)).size, es.length, "ids únicos");
assert.equal(EMOCIONES.length, 16);
for (const x of EMOCIONES) for (const k of ["cuerpo", "actos", "dentro"] as const) {
  assert.ok(x.es[k].length >= 2, `${x.es.n}.${k}`);
  assert.equal(x.es[k].length, x.en[k].length, `${x.es.n}.${k} en los dos idiomas`);
}
for (const s of SENTIDOS) assert.equal(s.es[1].length, s.en[1].length, s.es[0]);
console.log("mundo y emociones ok");
