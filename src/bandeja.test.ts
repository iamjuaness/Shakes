// Ejecutar: node src/bandeja.test.ts
import assert from "node:assert/strict";
import { anadirIdea, cambiarEstado, leerIdeas, marcarConvertida, quitarIdea, tituloDe, vincular } from "./bandeja.ts";

const a = anadirIdea([], "  ¿Y si el faro es de ella?  ", new Date("2026-01-01T10:00:00Z"), "1");
assert.deepEqual(a, [{ id: "1", texto: "¿Y si el faro es de ella?", en: "2026-01-01T10:00:00.000Z" }]);
assert.equal(anadirIdea(a, "   "), a, "vacío no cambia nada");
const b = anadirIdea(a, "otra", new Date(), "2");
assert.deepEqual(b.map((i) => i.id), ["2", "1"], "la nueva va primero");
assert.deepEqual(quitarIdea(b, "2").map((i) => i.id), ["1"]);
assert.deepEqual(leerIdeas(undefined), []);
assert.deepEqual(leerIdeas({ ideas: "roto" }), []);
assert.equal(leerIdeas({ ideas: [{ id: "x", texto: "ok", en: "" }, null, { texto: 3 }] }).length, 1, "ignora lo dañado");
console.log("ideas ok");

// Jardín de ideas (CRT-01, CRT-04)
{
  const a = { id: "a", texto: "uno", en: "" }, b = { id: "b", texto: "dos", en: "" }, c = { id: "c", texto: "tres", en: "" };
  const base = [a, b, c];
  assert.equal(cambiarEstado(base, "b", "brote")[1].estado, "brote");
  const v = vincular(base, "a", "b");
  assert.deepEqual([v[0].vinculos, v[1].vinculos], [["b"], ["a"]], "enlace en los dos sentidos");
  assert.deepEqual(vincular(v, "a", "b")[0].vinculos, [], "repetir lo quita");
  assert.equal(vincular(base, "a", "a"), base, "no se enlaza consigo misma");
  assert.equal(vincular(base, "a", "zz"), base, "ni con una que no existe");
  assert.deepEqual(quitarIdea(v, "b")[0].vinculos, [], "quitar limpia los enlaces");
  const m = marcarConvertida(base, "a", "escena", "e1")[0];
  assert.deepEqual([m.estado, m.convertida], ["lista", { tipo: "escena", id: "e1" }]);
  assert.equal(tituloDe("Primera línea\nresto"), "Primera línea");
  assert.equal(tituloDe("x".repeat(80)).length, 58);
  console.log("jardín ok");
}
