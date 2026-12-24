// Reads a script in Fountain that another program made (EXP-06). The round trip of each element is in scripts/ida-vuelta.mjs.
// Run: node src/guion/fountain.test.ts
import assert from "node:assert/strict";
import { fountain } from "./guion.ts";
import { leerFountain } from "./leerFountain.ts";

const { obra, comentarios } = leerFountain(`\ufeffTitle:
    _**EL FARO**_
    *Una historia de mar*
Credit: escrito por
Author: Ana Mar
Draft date: 12/03/2026
Contact:
    Calle del Puerto 1
    ana@faro.example

FADE IN:

EXT. PLAYA - DÍA #12A#

= Ana llega.

La marea sube. [[¿Y la barca?]]
    Las olas RUGEN.

ANA ^
(para sí, muy
bajo)
**Nadie** viene.
  
Nunca.

LUIS (O.S.)
¡Ana!

¡BUM!

/* Una escena
que ya no va. */

> CORTE BRUSCO

.EN SUEÑOS

@McAnder
Hola *mar

> **FIN** <

~La mar estaba serena

# Acto dos

= El invierno.

## La torre

INT. FARO - NOCHE

Sube 2 * 3 escalones\\* y \\_calla\\_.

===

int. cocina - luego

Come.
`, "Eva");

assert.deepEqual([obra.title, obra.meta], ["EL FARO Una historia de mar", { author: "Ana Mar", year: "2026", blurb: "Contact: Calle del Puerto 1, ana@faro.example" }]);
const [principio, playa, suenos, acto] = obra.children;
assert.deepEqual([acto.kind, acto.title, acto.summary, acto.children.map((e) => e.title)], ["act", "Acto dos", "El invierno.", ["La torre", "int. cocina - luego"]]);
assert.equal(principio.content, '<p data-sp="transition">FADE IN:</p>');
const id = comentarios[0].id;
assert.equal(playa.content, `<p data-sp="heading">EXT. PLAYA - DÍA</p><p><span data-c="${id}">La marea sube.<br>Las olas RUGEN.</span></p><p data-sp="character">ANA</p><p data-sp="dialogue">(para sí, muy<br>bajo)<br><strong>Nadie</strong> viene.</p><p data-sp="dialogue">Nunca.</p><p data-sp="character">LUIS (O.S.)</p><p data-sp="dialogue">¡Ana!</p><p>¡BUM!</p><p data-sp="transition">CORTE BRUSCO</p>`);
assert.deepEqual([playa.title, playa.summary], ["EXT. PLAYA - DÍA", "Ana llega."]);
assert.deepEqual(comentarios.map((c) => [c.cap, c.cita, c.texto, c.autor]), [[playa.id, "La marea sube. Las olas RUGEN.", "¿Y la barca?", "Eva"], [playa.id, "", "Una escena\nque ya no va.", "Eva"]]);
assert.equal(suenos.content, '<p data-sp="heading">EN SUEÑOS</p><p data-sp="character">McAnder</p><p data-sp="dialogue">Hola *mar</p><p><strong>FIN</strong></p><p data-sp="music">La mar estaba serena</p>');
assert.equal(acto.children[0].content, '<p data-sp="heading">INT. FARO - NOCHE</p><p>Sube 2 * 3 escalones* y _calla_.</p>');

// What Shakes writes again is the same script. The headings and the names go out in capitals.
const igual = (n: typeof obra): unknown => [n.title.toUpperCase(), n.summary, n.content?.replace(/<\/?span[^>]*>/g, "").toUpperCase(), n.children.map(igual)];
assert.deepEqual(igual(leerFountain(fountain(obra)).obra), igual(obra));

// A text without anything of Fountain, an empty one, and marks without an end.
assert.equal(leerFountain("Hola.\n\nAdiós.").obra.children[0].content, "<p>Hola.</p><p>Adiós.</p>");
assert.equal(leerFountain("\n\n").obra.children.length, 0);
assert.equal(leerFountain("Uno [[dos\n\ntres /* cuatro").obra.children[0].content, "<p>Uno [[dos</p><p>tres /* cuatro</p>");
{ const t0 = performance.now(); leerFountain("[[ /* * _ ".repeat(20000)); leerFountain("ANA\nHola _que_ *tal*.\n\n".repeat(20000)); assert.ok(performance.now() - t0 < 4000, "a long file does not stop the app"); }
console.log("fountain ok");
