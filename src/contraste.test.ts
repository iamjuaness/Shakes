// Run: node src/contraste.test.ts
import assert from "node:assert/strict";
import { beatsSinEscena, contrastar, desvio, medirPlan, type AvisoPlan } from "./contraste.ts";
import { lugares, tramasDe } from "./escaleta.ts";
import { narradorDe } from "./lengua/narracion.ts";
import { nuevaTrama } from "./relato.ts";
import type { Card, Node } from "./tree.ts";

const TERCERA = ["Ella cerró la puerta y dejó su abrigo en la silla.", "Él la miró. Se acercó a ella con su lámpara, y les dio la espalda a ellos.", "—Yo no iré, me quedo con mi madre —dijo ella."];
const PRIMERA = ["Yo cerré la puerta y dejé mi abrigo en la silla.", "Me acerqué. Mi madre me miró desde su silla, y nosotros no dijimos nada."];
assert.deepEqual([narradorDe(TERCERA, "es").persona, narradorDe(PRIMERA, "es").persona, narradorDe(["Llueve."], "es").persona, narradorDe(PRIMERA, "fr").persona], ["tercera", "primera", null, null], "what a character says is not the narrator");
assert.equal(narradorDe(["I closed the door and left my coat on the chair. My mother looked at me, and we said nothing."], "en").persona, "primera");
assert.deepEqual(narradorDe(["Ana pensó en el faro. Leo no recordaba nada. Eva salió."], "es", [["Ana"], ["Leo", "Leoncio"], ["Eva"]]).dentro, [0, 1]);

const cards: Card[] = [["ana", "Ana"], ["leo", "Leo"], ["eva", "Eva"]].map(([id, name]) => ({ id, type: "character", name, notes: "" })), gente = new Set(cards.map((c) => c.id));
cards.push({ id: "faro", type: "place", name: "Faro", notes: "" });
const p = (l: string[]) => l.map((x) => `<p>${x}</p>`).join("");
const cap = (id: string, content: string, mas: Partial<Node> = {}): Node => ({ id, kind: "chapter", title: "T" + id, content, children: [], ...mas });
const ver = (c: Node, tramas = [nuevaTrama("Amor")]): AvisoPlan[][] => { const ls = lugares({ id: "B", kind: "book", title: "", children: [c] }), de = tramasDe(ls, tramas), m = medirPlan(c, "es", cards, {}); return ls[0].filas.map((f, i) => contrastar(f, m[i], gente, de.get(f.id) ?? [])); };

const m = medirPlan(cap("c", `${p(["Ana entró en el Faro.", "Leo pensó."])}<hr data-escena="s2">${p(PRIMERA)}`), "es", cards, { "c|ana": "no" });
assert.deepEqual(m.map((x) => [x.id, x.nombrados, x.dentro, x.persona]), [["c", ["leo"], ["leo"], null], ["s2", [], [], "primera"]], "the decision «it is not Ana» is of the chapter");

// People
assert.deepEqual(ver(cap("c", "<p>Ana y Eva hablan.</p>", { escenas: { c: { pov: "ana", presentes: ["leo", "faro"] } } })), [[{ tipo: "falta", ids: ["leo"] }, { tipo: "sobra", ids: ["eva"] }]]);
assert.deepEqual(ver(cap("c", "<p>Ana y Eva hablan.</p>", { escenas: { c: { pov: "ana" } } })), [[]], "without a list of people, a name is not too many");
assert.deepEqual(ver(cap("c", p(PRIMERA), { escenas: { c: { pov: "ana" } } })), [[]], "in the first person the narrator has no name");
assert.deepEqual(contrastar({ ...lugares({ id: "B", kind: "book", title: "", children: [cap("c", "", { escenas: { c: { presentes: ["ana"] } } })] })[0].filas[0] }, { id: "c", palabras: 9, nombrados: [], dudosos: ["ana", "leo"], persona: null, dentro: [] }, gente, []), [], "a name that two cards share is not a notice");
// The goal
assert.deepEqual(ver(cap("c", "<p>uno dos tres cuatro cinco seis siete</p>", { goal: 10 })), [[]], "30 % is not too much");
assert.deepEqual([ver(cap("c", "<p>uno dos tres</p>", { goal: 10 })), ver(cap("c", "<p>uno dos tres</p>", { goal: 2 }))], [[[{ tipo: "meta", pct: -70 }]], [[{ tipo: "meta", pct: 50 }]]]);
assert.deepEqual([desvio(130, 100), desvio(131, 100), desvio(0, 100), desvio(5)], [0, 31, -100, 0]);
// The point of view
assert.deepEqual(ver(cap("c", p([...TERCERA, "Ana entró. Leo pensó en el mar."]), { escenas: { c: { pov: "ana" } } })), [[{ tipo: "otroPov", ids: ["leo"] }]]);
assert.deepEqual(ver(cap("c", p([...TERCERA, "Ana sintió frío. Leo pensó en el mar."]), { escenas: { c: { pov: "ana" } } })), [[]], "to be in two heads is a notice of the review, not of the plan");
assert.deepEqual(ver(cap("c", p([...PRIMERA, "Ana sintió frío."]), { escenas: { c: { pov: "ana" } } })), [[{ tipo: "povPrimera", ids: ["ana"] }]]);
// Beats
const amor = { ...nuevaTrama("Amor"), beats: [{ id: "x", texto: "Se ven", escenaId: "c" }, { id: "y", texto: "Suelto" }, { id: "z", texto: "Perdido", escenaId: "no" }] };
assert.deepEqual([ver(cap("c", "", { escenas: { c: { pov: "ana" } }, goal: 500 }), [amor]), ver(cap("c", "<p>Hola.</p>"), [amor])], [[[{ tipo: "beat", trama: "Amor", texto: "Se ven" }]], [[]]]);
assert.deepEqual(beatsSinEscena(lugares({ id: "B", kind: "book", title: "", children: [cap("c", "")] }), [amor]).map((x) => x.beat.id), ["y", "z"]);
console.log("contraste ok");
