// Run: node src/fichas.test.ts
import assert from "node:assert/strict";
import { anadirCampo, buscarFichas, camposDe, cambiarCampo, crearTipo, idTipo, leerEtiquetas, leerTipos, quitarCampo, quitarTipo, usosDe, valoresDe } from "./fichas.ts";
import { newProject, type Card } from "./tree.ts";

const ficha = (id: string, extra: Partial<Card> = {}): Card => ({ id, type: "object", name: id, notes: "", ...extra });
assert.deepEqual(leerTipos({ fichas: { tipos: [null, { id: 3 }, { id: "a", nombre: "A", campos: [{ id: "x", nombre: "X", tipo: "raro" }, 7] }] } }), [{ id: "a", nombre: "A", campos: [{ id: "x", nombre: "X", tipo: "texto" }] }]);

let p = newProject("book", "N"), tipo: string;
[p, tipo] = crearTipo(p, " Hechizo ", "object");
p = anadirCampo(p, tipo, { nombre: "Coste", tipo: "texto" });
p = anadirCampo(p, "character", { nombre: "Maestro", tipo: "ficha" }); // a type of the app gets a field
const [coste] = camposDe(tipo, leerTipos(p.ext)), [maestro] = camposDe("character", leerTipos(p.ext));
p = { ...p, cards: [ficha("Bola", { tipo, campos: { [coste.id]: "Una vela" }, etiquetas: ["fuego"] }), ficha("Ana", { type: "character", alias: "Anita", campos: { [maestro.id]: "Bola" } }), ficha("Perdida", { tipo: "ya-no-esta" })] };
assert.deepEqual(p.cards.map((c) => idTipo(c, leerTipos(p.ext))), [tipo, "character", "object"]);
assert.deepEqual(valoresDe(p.cards[1], leerTipos(p.ext), p.cards), [["Maestro", "Bola"]]);

// The first deletion of a field only hides it: its values stay until the user says yes.
let q = quitarCampo(p, tipo, coste.id);
assert.equal(usosDe(q, coste.id), 1);
assert.deepEqual(valoresDe(q.cards[0], leerTipos(q.ext), q.cards), []);
assert.deepEqual(valoresDe(q.cards[0], leerTipos(cambiarCampo(q, tipo, coste.id, { oculto: undefined }).ext), q.cards), [["Coste", "Una vela"]]);
q = quitarCampo(q, tipo, coste.id, true);
assert.deepEqual([usosDe(q, coste.id), camposDe(tipo, leerTipos(q.ext)).length, q.cards[1] === p.cards[1]], [0, 0, true]);
assert.equal(quitarTipo(p, tipo), p, "a card uses the type");
assert.deepEqual(leerTipos(quitarTipo({ ...p, cards: [] }, tipo).ext).map((x) => x.id), ["character"]);

const nombres = (s: string) => buscarFichas(p.cards, s).map((c) => c.name);
assert.deepEqual([nombres("anita"), nombres("FUEGO"), nombres("vela una"), nombres("bóla vela"), nombres("nada"), nombres(" ").length], [["Ana"], ["Bola"], ["Bola"], ["Bola"], [], 3]);
assert.deepEqual(leerEtiquetas("magia, #Fuego,, fuego ,"), ["magia", "fuego"]);
console.log("fichas ok");
