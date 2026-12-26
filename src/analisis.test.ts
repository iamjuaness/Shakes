// Run: node src/analisis.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crearAnalisis, sinTexto, type DatosAnalisis, type Estadisticas, type ParteRevision, type Respuesta, type Tarea } from "./analisis.ts";
import { ponerLector } from "./lengua/idiomas.ts";
import type { Metricas } from "./metricas.ts";
import { leerHistoria } from "./relato.ts";
import { analizar } from "./reglas.ts";
import { analyze, dialogueShare, prosa, type Card, type Node } from "./tree.ts";

ponerLector(async (i) => new Uint8Array(readFileSync(`public/lexico-${i}.bin`)));
const cap = (id: string, texto: string): Node => ({ id, kind: "chapter", title: id, content: `<p>${texto}</p>`, children: [] });
const libro = (...children: Node[]): Node => ({ id: "l", kind: "book", title: "Libro", meta: { author: "Ana" }, children });
const irene: Card[] = [{ id: "i", type: "character", name: "Irene", notes: "", age: "43" }];
const datos = (l: Node, mas: Partial<DatosAnalisis> = {}): DatosAnalisis => ({ base: "", ui: "es", lang: "es", libro: sinTexto(l), cards: irene, historia: leerHistoria({}), ...mas });

let salida: Respuesta[] = [], turno = 0;
const atender = crearAnalisis((r) => salida.push(r), () => Promise.resolve());
const pedir = async (tarea: Tarea, l: Node, cambiados: Node[], mas: Partial<DatosAnalisis> = {}) => { salida = []; await atender({ turno: ++turno, tarea, cambiados, orden: l.children.map((c) => c.id), datos: datos(l, mas) }); return salida; };
const parte = <T>(id?: string) => salida.find((r) => !r.fin && r.capId === id)?.parte as T;

const a = cap("a", "Caminó lentamente. Salió de de casa."), b = cap("b", "Irene tenía 34 años."), l = libro(a, b);
assert.ok(!JSON.stringify(sinTexto(l)).includes("Caminó"), "the tree goes without its text");
await pedir("revision", l, [a, b]);
assert.deepEqual(parte<ParteRevision>("a").hallazgos.map((h) => h.regla), ["ED-ADVERBIO", "palabra-doble"]);
assert.deepEqual(parte<ParteRevision>().hallazgos, []);
assert.deepEqual([salida[salida.length - 1].fin, salida[salida.length - 1].error], [true, undefined]);

// Only the chapter that changed is calculated again
{
  const antes = parte<ParteRevision>("a"), b2 = cap("b", "Llegó rápidamente."), l2 = libro(a, b2);
  await pedir("revision", l2, [b2]);
  assert.ok(antes.hallazgos.length && salida.some((r) => r.capId === "a" && !r.parte), "the page has the chapter that did not change");
  assert.deepEqual(parte<ParteRevision>("b").hallazgos.map((h) => h.cita), ["rápidamente"]);
  await pedir("revision", l2, [], { grafias: [{ id: "g", de: "casa", a: "hogar" }] });
  assert.deepEqual(parte<ParteRevision>("a").hallazgos.map((h) => h.regla), ["ED-ADVERBIO", "palabra-doble", "ED-GRAFIA"], "the style sheet changes the result");
  await pedir("revision", libro(b2), []);
  assert.ok(!salida.some((r) => r.capId === "a"), "a chapter that is not in the book");
}
// A new request of the same task stops the one before it
{
  salida = [];
  const c = cap("c", "Uno."), x = libro(a, c), p = (t: number) => ({ turno: t, tarea: "metricas" as const, cambiados: [a, c], orden: ["a", "c"], datos: datos(x) });
  await Promise.all([atender(p(100)), atender(p(101))]);
  assert.deepEqual([salida.some((r) => r.turno === 100 && r.fin), salida.filter((r) => r.turno === 101 && r.fin).length], [false, 1]);
  assert.equal((salida.find((r) => r.turno === 101 && r.capId === "c")!.parte as Metricas).palabras, 1);
}
// The continuity gives the same as in the page, and a failure comes back as an answer
assert.deepEqual((await pedir("continuidad", l, [a, b]))[0].parte, analizar(l, irene, leerHistoria({})));
assert.equal((salida[0].parte as unknown[]).length, 1);
console.error = () => {}; // this failure is part of the test
await pedir("continuidad", l, [], { historia: undefined });
assert.ok(salida[salida.length - 1].error);

// The files to export, with the steps
for (const tipo of ["docx", "epub", "pdf"] as const) {
  await pedir(tipo, l, [], { exportar: { fuente: null, maqueta: { fuente: "courier" } } });
  const fin = salida[salida.length - 1], bytes = (fin.parte as { datos: Uint8Array }).datos;
  assert.deepEqual([fin.fin, String.fromCharCode(...bytes.slice(0, 2)), new Set(salida.slice(0, -1).map((r) => (r.parte as { paso: string }).paso)).size], [true, tipo === "pdf" ? "%P" : "PK", 3], tipo);
}
{ // The statistics of the book and of its open chapter
  await pedir("estadisticas", l, [a, b], { actual: "b" });
  const de = (n: Node) => ({ s: analyze(prosa(n), ["Irene"], "es"), dialogo: dialogueShare(n) });
  assert.deepEqual(parte<Estadisticas>(), { libro: de(l), actual: { ...de(b), id: "b" } });
  await pedir("estadisticas", l, []);
  assert.equal("actual" in parte<Estadisticas>(), false);
}
console.log("análisis ok");
