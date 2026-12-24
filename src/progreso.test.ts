import assert from "node:assert/strict";
import { cuota, diaSemana, diasDeEscritura, mejorRacha, modoDe, pasos, racha, siguiente, sumarDias } from "./progreso.ts";
import { addChild, newProject, update } from "./tree.ts";

let p = newProject("book", "Mi libro", undefined, "es");
assert.equal(siguiente(pasos(p, p.book))!.id, "datos");
p = { ...p, book: { ...p.book, meta: { author: "Ana" } }, cards: [{ id: "a", type: "character", name: "Ana", notes: "" }] };
assert.equal(siguiente(pasos(p, p.book))!.id, "estructura");
while (p.book.children.length < 3) p = { ...p, book: addChild(p.book, p.book.id)[0] };
assert.equal(siguiente(pasos(p, p.book))!.id, "escribir");
p = { ...p, goal: 3, book: update(p.book, p.book.children[0].id, (n) => ({ ...n, content: "<p>una dos tres</p>" })) };
const revisar = siguiente(pasos(p, p.book))!;
assert.deepEqual([revisar.id, revisar.n, revisar.de], ["revisar", 0, 3]);
p = { ...p, book: { ...p.book, children: p.book.children.map((c) => ({ ...c, status: "final" as const })) }, ext: { maqueta: { [p.book.id]: {} }, publicacion: { [p.book.id]: {} } } };
assert.equal(siguiente(pasos(p, p.book)), undefined);
assert.equal(modoDe("layout"), "publicar");
assert.equal(modoDe("plugins"), undefined);
assert.equal(modoDe("magia"), "planificar", "a tool belongs to a mode");
console.log("progreso ok");

// Rachas y fecha límite
const hoy = "2026-12-04"; // viernes
assert.equal(diaSemana(hoy), 5);
assert.equal(sumarDias("2026-03-28", 2), "2026-03-30"); // cambio de hora: no salta ni repite
const log = (dias: Record<string, number>) => Object.fromEntries(Object.entries(dias).map(([d, n]) => [d, { start: 0, end: n }]));
const l = log({ "2026-12-01": 300, "2026-12-02": 50, "2026-12-03": 400 });
assert.equal(racha(l, 0, [], hoy), 3, "hoy aún sin escribir no rompe la racha");
assert.equal(racha(l, 100, [], hoy), 1, "con meta, el día corto la corta");
assert.equal(racha({ ...l, [hoy]: { start: 0, end: 10 } }, 0, [], hoy), 4);
const finde = log({ "2026-11-27": 100, "2026-11-30": 100, "2026-12-01": 100 }); // viernes, lunes, martes
assert.equal(racha(finde, 0, [], "2026-12-01"), 2);
assert.equal(racha(finde, 0, [0, 6], "2026-12-01"), 3, "sábado y domingo libres no la rompen");
assert.equal(mejorRacha(finde, 0, [0, 6], "2026-12-04"), 3);
assert.equal(mejorRacha(l, 100, [], hoy), 1);
assert.equal(diasDeEscritura("2026-12-01", "2026-12-07", [0, 6]), 5);
assert.deepEqual(cuota(1000, 0, 2000, "2026-12-08", hoy, []), { diaria: 200, dias: 5 });
assert.deepEqual(cuota(1100, 100, 2000, "2026-12-08", hoy, []), { diaria: 200, dias: 5 }, "lo escrito hoy no baja la cuota de hoy");
assert.equal(cuota(1000, 0, 2000, "2026-12-01", hoy), null, "fecha pasada");
assert.deepEqual(cuota(3000, 0, 2000, "2026-12-08", hoy), { diaria: 0, dias: 5 });
