// Ejecutar: node src/estilo.test.ts
import assert from "node:assert/strict";
import { anadirTermino, comoFichas, conGlosa, copiarHoja, definirTermino, glosa, leerTerminos, ponerHoja, quitarTermino } from "./estilo.ts";

assert.deepEqual(leerTerminos(undefined), []);
assert.deepEqual(leerTerminos({ estilo: [null, { texto: "x", tipo: "otro" }, { id: "1", texto: "Qéntar", tipo: "inventado" }] }).map((x) => x.texto), ["Qéntar"]);
let ts = anadirTermino([], "  Qéntar ", "inventado", "1");
assert.deepEqual(ts, [{ id: "1", texto: "Qéntar", tipo: "inventado" }]);
assert.equal(anadirTermino(ts, "qéntar", "nombre"), ts, "repetido (sin mayúsculas): sin cambio");
assert.equal(anadirTermino(ts, "  ", "nombre"), ts, "vacío: sin cambio");
assert.equal(comoFichas(ts)[0].name, "Qéntar");
assert.deepEqual(quitarTermino(ts, "1"), []);

// The definition of a term: the glossary of the book (MAQ-10). The space after a word stays while you write.
assert.equal(definirTermino(ts, "1", " Una ")[0].nota, "Una ");
ts = definirTermino(ts, "1", "Una lámpara. ");
assert.deepEqual(glosa({ estilo: [...ts, { id: "2", texto: "Irene", tipo: "nombre" }] }), [["Qéntar", "Una lámpara."]]);
assert.deepEqual([conGlosa({ glosario: true }, { estilo: ts }), conGlosa({ glosario: false }, { estilo: ts }), conGlosa(undefined, { estilo: ts })], [{ glosario: true, glosa: [["Qéntar", "Una lámpara."]] }, { glosario: false }, undefined]);
assert.deepEqual([ponerHoja({}, copiarHoja({ estilo: ts }))!.ext.estilo[0].nota, ponerHoja({ estilo: definirTermino(ts, "1", "La mía.") }, copiarHoja({ estilo: ts }))!.ext.estilo[0].nota], ["Una lámpara. ", "La mía."]);
assert.equal(definirTermino(ts, "1", "")[0].nota, undefined);

// The style sheet goes to another project (LEN-05)
{
  const uno = { estilo: ts, editorial: { grafias: [{ id: "g", de: "reino", a: "Reino" }], numeros: 9 }, tipografia: { comillas: "“”", dialogo: "–" } };
  const otro = { estilo: [{ id: "9", texto: "Irene", tipo: "nombre" }], editorial: { grafias: [{ id: "h", de: "Reino", a: "Imperio" }], ignorados: ["x"] }, tipografia: { internas: "‘’" } };
  const r = ponerHoja(otro, copiarHoja(uno))!, e = r.ext.editorial;
  assert.deepEqual([r.terminos, r.grafias, r.ext.estilo.map((x: any) => x.texto)], [1, 1, ["Irene", "Qéntar"]]);
  assert.deepEqual([e.grafias.map((g: any) => [g.de, g.a]), e.numeros, e.ignorados], [[["reino", "Reino"]], 9, ["x"]]);
  assert.deepEqual(r.ext.tipografia, { internas: "‘’", comillas: "“”", dialogo: "–" });
  assert.deepEqual([ponerHoja(r.ext, copiarHoja(uno))!.terminos, ponerHoja(r.ext, copiarHoja(uno))!.grafias], [0, 0], "the second time there is nothing new");
  assert.deepEqual([ponerHoja({}, "x"), ponerHoja({}, "{}"), ponerHoja({}, "null")], [null, null, null]);
  const raro = ponerHoja({}, JSON.stringify({ tipo: "shakes-estilo", terminos: [1, { texto: 2 }], grafias: "x", numeros: 1e9, tipografia: { comillas: "<b>" } }))!;
  assert.deepEqual([raro.ext.estilo, raro.ext.editorial.grafias, raro.ext.editorial.numeros, raro.ext.tipografia], [[], [], 0, {}]);
}
console.log("estilo ok");
