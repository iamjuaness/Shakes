// Ejecutar: node src/reglas.test.ts
import assert from "node:assert/strict";
import type { EscenaMeta } from "./escena.ts";
import { leerFecha } from "./fecha.ts";
import { absorberTramas, fijarSaber, leerHistoria, marcar, nuevaTrama, nuevoAcontecimiento, nuevoBeat, revisarTrama, vacia, type Trama } from "./relato.ts";
import { setLang } from "./i18n.ts";
import { analizar, casiIgual, horasEntre, leerViajes, numero, vigentes } from "./reglas.ts";
import type { Card, Node } from "./tree.ts";

const cap = (id: string, { fecha, escena, ...extra }: Partial<Node> & { fecha?: string; escena?: EscenaMeta } = {}): Node => ({ id, kind: "chapter", title: id, content: "<p>x</p>", children: [], ...(fecha || escena ? { escenas: { [id]: { ...escena, ...(fecha ? { fecha: leerFecha(fecha)! } : {}) } } } : {}), ...extra });
const libro = (...hijos: Node[]): Node => ({ id: "b", kind: "book", title: "L", children: hijos });
const ficha = (id: string, type: Card["type"] = "character"): Card => ({ id, type, name: id.toUpperCase(), notes: "" });
const cards = [ficha("ana"), ficha("faro", "place"), ficha("puerto", "place")];

// lectura tolerante
assert.deepEqual(leerHistoria(undefined), vacia());
assert.deepEqual(leerHistoria({ historia: { tramas: "roto", eventos: [null, 3] } }), vacia());

// CON-008 / CON-001: fichas borradas
let r = analizar(libro(cap("e1", { escena: { pov: "fantasma", lugar: "faro", presentes: ["ana", "otro"] } })), cards, vacia());
assert.deepEqual(r.map((x) => x.regla).sort(), ["CON-001", "CON-008"]);

// CON-003: dos lugares el mismo día
const dos = libro(cap("e1", { fecha: "2026-01-01", escena: { pov: "ana", lugar: "faro" } }), cap("e2", { fecha: "2026-01-01", escena: { presentes: ["ana"], lugar: "puerto" } }));
r = analizar(dos, cards, vacia());
assert.equal(r.filter((x) => x.regla === "CON-003").length, 1);
assert.match(r[0].mensaje, /^Posible inconsistencia/);
assert.equal(analizar(libro(cap("e1", { fecha: "2026-01-01", escena: { pov: "ana", lugar: "faro" } }), cap("e2", { fecha: "2026-01-02", escena: { pov: "ana", lugar: "puerto" } })), cards, vacia()).length, 0, "días distintos: sin hallazgo");

assert.equal(analizar(libro(cap("e1", { fecha: "2026-01", escena: { pov: "ana", lugar: "faro" } }), cap("e2", { fecha: "2026-01", escena: { pov: "ana", lugar: "puerto" } })), cards, vacia()).length, 0, "the same month is not the same day");
// Two scenes of one chapter (ESC-01): each one has its place. Before, a chapter had only one.
const doble = (d1: string, d2: string): Node => ({ ...cap("e1"), content: '<p>Uno.</p><hr data-escena="s2"><p>Dos.</p>', escenas: { e1: { pov: "ana", lugar: "faro", fecha: leerFecha(d1)! }, s2: { pov: "ana", lugar: "puerto", fecha: leerFecha(d2)! } } });
assert.equal(analizar(libro(doble("2026-01-01", "2026-01-02")), cards, vacia()).length, 0);
r = analizar(libro(doble("2026-01-01T08:00", "2026-01-01")), cards, vacia());
assert.deepEqual(r[0].evidencia, [{ escenaId: "e1" }, { escenaId: "s2" }, { fichaId: "ana" }]);
assert.match(r[0].mensaje, /el 1 de enero de 2026 \(«e1 · Uno\.» y «e1 · Dos\.»\)/);
// The messages are in the language of the app (EXP-05), and the key of the finding is not: what the user decided stays.
setLang("en");
{ const [x] = analizar(libro(doble("2026-01-01T08:00", "2026-01-01")), cards, vacia()); assert.match(x.mensaje, /^Possible inconsistency: ANA is in two places on .*2026 \(“e1 · Uno\.” and “e1 · Dos\.”\)\.$/); assert.equal(x.clave, r[0].clave); }
{ const [x] = analizar(libro(cap("e1", { content: "<p>Ana tenía los ojos azules.</p>" })), [{ ...ficha("ana"), name: "Ana", notes: "Ojos verdes." }], vacia()); assert.equal(x.mensaje, "Possible inconsistency: “e1” gives Ana eyes “blue”, and the card says “green”."); }
setLang("es");

// CON-004: conoce antes del suceso
let h = vacia();
const ev = { ...nuevoAcontecimiento("El secreto"), escenaId: "e3" };
h = { ...h, eventos: [ev] };
h = fijarSaber(h, "ana", ev.id, "conoce", "e1");
r = analizar(libro(cap("e1"), cap("e2"), cap("e3")), cards, h);
assert.deepEqual(r.map((x) => x.regla), ["CON-004"]);
h = fijarSaber(h, "ana", ev.id, "conoce", "e3");
assert.equal(analizar(libro(cap("e1"), cap("e2"), cap("e3")), cards, h).length, 0, "después del suceso: bien");
// A memory told later: the dates say that she knew it after the event.
assert.equal(analizar(libro(cap("e1", { fecha: "1820" }), cap("e2"), cap("e3", { fecha: "1810" })), cards, fijarSaber(h, "ana", ev.id, "conoce", "e1")).length, 0);
assert.equal(analizar(libro(cap("e3", { fecha: "1820" }), cap("e1", { fecha: "1810" })), cards, fijarSaber(h, "ana", ev.id, "conoce", "e1")).length, 1);
assert.equal(fijarSaber(h, "ana", ev.id, "").conocimiento.length, 0, "vaciar quita el registro");

// CON-007: trama abierta sin actividad reciente
const t = { ...nuevaTrama("Venganza"), beats: [nuevoBeat("inicio", "e1")] };
const muchas = libro(...["e1", "e2", "e3", "e4", "e5", "e6", "e7"].map((i) => cap(i)));
r = analizar(muchas, cards, { ...vacia(), tramas: [t] });
assert.deepEqual(r.map((x) => x.regla), ["CON-007"]);
assert.equal(analizar(muchas, cards, { ...vacia(), tramas: [{ ...t, abierta: false }] }).length, 0, "cerrada: sin hallazgo");

// estados de los hallazgos
const clave = r[0].clave;
assert.equal(vigentes(r, marcar(vacia(), clave, "resuelto").hallazgos).length, 0);
assert.equal(vigentes(r, marcar(marcar(vacia(), clave, "resuelto"), clave, null).hallazgos).length, 1, "reabrir");

// CON-002: nombres casi iguales; los de otra ficha, las palabras comunes y la hoja de estilo no cuentan
assert.ok(casiIgual("Matteo", "Mateo") && casiIgual("Tomas", "Tomás") && casiIgual("Brnuo", "Bruno") && casiIgual("Irena", "Irene"));
assert.ok(!casiIgual("Mateo", "Mateo") && !casiIgual("Ana", "Ada") && !casiIgual("Marta", "Mario"));
const gente = [{ ...ficha("m"), name: "Mateo" }, { ...ficha("r"), name: "Rosas" }, { ...ficha("t"), name: "Marisa" }, { ...ficha("u"), name: "Marina" }];
const con = (html: string, c = gente, ts: string[] = []) => analizar(libro(cap("e1", { content: html })), c, vacia(), ts);
assert.deepEqual(con("<p>Matteo llegó. Mateo no.</p>").map((x) => x.regla), ["CON-002"]);
assert.equal(con("<p>Matteo llegó.</p>", gente, ["Matteo"]).length, 0, "en la hoja de estilo: buena");
assert.equal(con("<p>Marisa y Marina son dos.</p>").length, 0, "dos fichas distintas");
assert.equal(con("<p>Cosas raras. Otras cosas. Rosas.</p>").length, 0, "una palabra común con mayúscula inicial no es un nombre");

// CON-005: un objeto en dos sitios el mismo día
const objetos = [ficha("daga", "object"), ficha("faro", "place"), ficha("puerto", "place")];
r = analizar(libro(cap("e1", { fecha: "2026-01-01", escena: { presentes: ["daga"], lugar: "faro" } }), cap("e2", { fecha: "2026-01-01", escena: { presentes: ["daga"], lugar: "puerto" } })), objetos, vacia());
assert.deepEqual(r.map((x) => x.regla), ["CON-005"]);

// CON-006: edad
const irene = [{ ...ficha("i"), name: "Irene", age: "43" }];
assert.deepEqual(con("<p>Irene tenía 34 años.</p>", irene).map((x) => x.regla), ["CON-006"]);
assert.equal(con("<p>Irene tenía 43 años. Bruno tenía 34 años.</p>", irene).length, 0);
assert.equal(analizar(libro(cap("e1", { fecha: "1990-01-01", content: "<p>Irene tenía 34 años.</p>" }), cap("e2", { fecha: "2000-01-01" })), irene, vacia()).length, 0, "la historia abarca diez años");
// CON-006: edades en letra
for (const [s, n] of Object.entries({ cero: 0, uno: 1, dos: 2, diecinueve: 19, veinte: 20, "veintitrés": 23, "veintiún": 21, "treinta y cuatro": 34, cien: 100, "ciento dos": 102, "thirty-four": 34, nineteen: 19, "one hundred and two": 102, "87": 87 })) assert.equal(numero(s), n, s);
const edad = (t: string, age = "43") => con(`<p>${t}</p>`, [{ ...ficha("i"), name: "Irene", age }]).filter((x) => x.regla === "CON-006").length;
for (const t of ["Irene tenía treinta y cuatro años.", "Irene tenía ya treinta y cuatro años de edad.", "Irene cumplió veintidós años.", "Irene, de treinta años, calló.", "Irene was thirty-four years old.", "Irene, aged thirty-four, left."]) assert.equal(edad(t), 1, t);
for (const t of ["Irene tenía cuarenta y tres años.", "Irene was forty-three years old.", "Irene, aged forty-three, left.", "Irene tenía unos treinta años.", "Irene tenía treinta y tantos años.", "Irene tiene veinte años de experiencia.", "Irene tiene dos hermanos.", "Irene was one of them."]) assert.equal(edad(t), 0, t);
assert.equal(edad("Irene tenía 34 años.", "cuarenta y tres"), 1, "la ficha también puede llevar la edad en letra");
assert.equal(edad("Irene tenía 43 años.", "Cuarenta y tres años"), 0);

// CON-009: eyes and hair (before 3.0, the tool «Inconsistencias»)
{
  const elena: Card = { id: "e", type: "character", name: "Elena", notes: "Ojos azules. Pelo negro, largo." }, luis: Card = { id: "l", type: "character", name: "Luis", notes: "", trait: "Brown eyes and short curly hair" };
  const de = (texto: string) => analizar(libro({ id: "c1", kind: "chapter", title: "Uno", content: `<p>${texto}</p>`, children: [] }), [elena, luis], vacia()).filter((x) => x.regla === "CON-009").map((x) => x.clave.split(":").slice(1).join(" "));
  assert.deepEqual(de("Elena abrió sus ojos verdes."), ["e c1 ojos color"]);
  assert.deepEqual(de("Los ojos de Elena eran azules."), []);
  assert.deepEqual(de("Elena se recogió el pelo rubio y corto."), ["e c1 pelo color", "e c1 pelo largo"]);
  assert.deepEqual(de("Elena tenía el pelo rizado."), [], "la ficha no dice la forma");
  assert.deepEqual(de("Elena cerró los ojos cansados."), [], "una palabra que no es un color");
  assert.deepEqual(de("Elena miró los ojos verdes de Luis."), [], "con dos nombres no se sabe de quién son");
  assert.deepEqual(de("Luis had blue eyes. Luis brushed his long straight hair."), ["l c1 ojos color", "l c1 pelo largo", "l c1 pelo forma"]);
  assert.deepEqual(de("Vio unos ojos verdes. Elena calló."), [], "en otra frase");
}

// UNI-01: the plots of the retired tool
{
  const viejo = { plots: [{ id: "p", name: "El robo", color: "#e5484d", desc: "La joya", chars: ["ana"] }, { id: "q", name: "Amor", tipo: "subtrama" }, null], map: { a: ["p", "q"], f: ["p"], z: "roto" }, notas: { "a|p": { texto: "Roban la joya", fase: "giro" }, "f|p": { fase: "resolucion" }, "a|q": { texto: 3, fase: "rara" } } };
  const ext = { otra: 1, tramas: viejo, historia: { tramas: [{ id: "q", nombre: "Ya estaba", abierta: true, beats: [] }], eventos: [] } }, copia = structuredClone(ext);
  const r = absorberTramas(ext, "2026-12-23T00:00:00Z"), h = leerHistoria(r);
  assert.deepEqual(ext, copia, "no toca la entrada");
  assert.ok(!("tramas" in r) && r.otra === 1 && r.migrado.tramas === "2026-12-23T00:00:00Z");
  assert.deepEqual(r.legado.tramas, viejo, "los datos viejos se conservan");
  assert.deepEqual(h.tramas.map((x) => [x.nombre, x.abierta, x.tipo, x.beats.length]), [["Ya estaba", true, undefined, 0], ["El robo", false, "principal", 2], ["Amor", true, "subtrama", 1]]);
  assert.deepEqual(h.tramas[1].beats.map((b) => [b.escenaId, b.texto, b.fase]), [["a", "Roban la joya", "giro"], ["f", "", "resolucion"]]);
  assert.deepEqual([h.tramas[1].color, h.tramas[1].desc, h.tramas[1].fichas], ["#e5484d", "La joya", ["ana"]]);
  assert.equal(new Set(h.tramas.map((x) => x.id)).size, 3, "un id que ya existe cambia");
  assert.equal(absorberTramas(r, "otra"), r, "la segunda vez no hace nada");
  // What a plot needs
  const orden = "abcdefg", cap = (b: { escenaId?: string }) => { const i = orden.indexOf(b.escenaId ?? "?"); return i < 0 ? undefined : i; };
  const tr = (en: string, abierta = true): Trama => ({ id: "t", nombre: "T", abierta, beats: [...en].map((c) => ({ id: c, texto: "", escenaId: c.toLowerCase(), ...(c < "a" ? { fase: "resolucion" as const } : {}) })) }); // a capital is the resolution
  assert.deepEqual(revisarTrama(tr("fa"), cap, 7), [{ tipo: "hueco", de: 1, a: 4 }, { tipo: "sinResolver" }], "el orden de los beats no importa");
  assert.deepEqual(revisarTrama(tr("a"), cap, 7), [{ tipo: "sinResolver" }, { tipo: "abandonada", de: 0 }]);
  assert.deepEqual(revisarTrama(tr("a", false), cap, 7), [], "una trama cerrada está resuelta");
  assert.deepEqual(revisarTrama(tr("aBc"), cap, 7), [{ tipo: "tras" }]);
  assert.deepEqual(revisarTrama(tr("zz"), cap, 7), [{ tipo: "vacia" }]);
}

// CON-010: a character who goes away before the last third
const card = (id: string, name: string, type: Card["type"] = "character"): Card => ({ id, type, name, notes: "" });
{
  const caps = (textos: string[], datos: Record<number, any> = {}): Node => ({ id: "B", kind: "book", title: "", children: textos.map((x, i): Node => ({ id: `c${i}`, kind: "chapter", title: `C${i}`, content: x && `<p>${x}</p>`, children: [], ...(datos[i] ? { escenas: { [`c${i}`]: datos[i] } } : {}) })) });
  const gente = [card("ana", "Ana María"), card("leo", "Leo")], ver = (b: Node) => analizar(b, gente, vacia()).filter((x) => x.regla === "CON-010").map((x) => [x.clave, x.evidencia[0].escenaId]);
  const seis = ["Ana María y Leo.", "Leo habla. ANA MARÍA calla.", "Ana María.", "Leo.", "Leo.", "Nadie."];
  assert.deepEqual(ver(caps(seis)), [["CON-010:ana", "c2"]], "Leo is in the last third");
  assert.deepEqual(ver(caps(seis, { 5: { presentes: ["ana"] } })), [], "the data of the scene count like the text");
  assert.deepEqual([ver(caps(seis.slice(0, 5))), ver(caps(["Ana María.", "Ana María.", "x", "x", "x", "x"])), ver(caps([...seis.slice(0, 5), "", "", "", ""]))], [[], [], []], "a short book, two scenes, or scenes that are not written: no notice");
  assert.deepEqual(ver(caps(["Ana.", "Ana.", "Ana.", "x", "x", "x"])), [], "«Ana» is not «Ana María»");
}
// CON-011: the trip takes more time than there is
{
  const f = (dia: number, hora?: string) => ({ año: 1900, mes: 3, dia, ...(hora ? { hora } : {}) }), v = { id: "v", de: "b", a: "a", horas: 10 };
  assert.deepEqual([horasEntre(f(1, "10:00"), f(1, "18:00")), horasEntre(f(1), f(1)), horasEntre(f(1), f(2)), horasEntre(f(1, "10:00"), f(1))].map(Math.round), [8, 24, 48, 14]);
  const cards = [card("ana", "Ana"), card("a", "Cádiz", "place"), card("b", "Madrid", "place")];
  const ver = (l: [string, ReturnType<typeof f>][], viajes = [v]) => analizar({ id: "B", kind: "book", title: "", children: l.map(([lugar, fecha], i): Node => ({ id: `c${i}`, kind: "chapter", title: `C${i}`, content: "", children: [], escenas: { [`c${i}`]: { lugar, fecha, presentes: ["ana"] } } })) }, cards, vacia(), [], {}, viajes).map((x) => x.clave);
  assert.deepEqual(ver([["a", f(1, "10:00")], ["b", f(1, "18:00")]]), ["CON-011:ana:c0:c1"], "one notice, not two for the same thing");
  assert.deepEqual(ver([["a", f(1, "08:00")], ["b", f(1, "18:00")]]), [], "ten hours are enough, and the two places on one day are right");
  assert.deepEqual(ver([["a", f(1)], ["b", f(1)]]), [], "without the hour, the trip is possible");
  assert.deepEqual([ver([["a", f(1, "10:00")], ["b", f(1, "18:00")]], []), ver([["a", f(1, "10:00")], ["b", f(1, "18:00")]], [{ ...v, horas: 0 }])], [["CON-003:1900-03-01:ana:c0:c1"], ["CON-003:1900-03-01:ana:c0:c1"]], "without the hours of the trip, the old rule");
  assert.deepEqual(ver([["b", f(3, "09:00")], ["a", f(3, "02:00")]]), ["CON-011:ana:c1:c0"], "the time of the story, not the order of the book");
  assert.deepEqual(ver([["a", f(1)], ["b", f(2)]], [{ ...v, horas: 72 }]), ["CON-011:ana:c0:c1"]);
  assert.deepEqual(leerViajes({ viajes: [null, { id: "x", de: 1, horas: "8" }, { de: "a" }] }), [{ id: "x", de: "1", a: "", horas: 8 }]);
}
console.log("reglas ok");
