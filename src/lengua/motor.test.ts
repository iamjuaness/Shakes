// The measure of the rules (LEN-04). A false notice costs more than an error that stays: the first limit is the strict one.
// Details, and the count on real text: node scripts/medir-lengua.mjs. Run: node src/lengua/motor.test.ts [language]
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { cargarLengua, contextoDe, idiomaDe, lenguaLista, ponerLector } from "./idiomas.ts";
import { IDIOMAS, revisar, type Idioma } from "./motor.ts";

// The largest number of correct sentences with a high notice. If a new rule passes it, the rule does not enter.
const FALSAS: Record<Idioma, number> = { es: 0, en: 0, pt: 0, fr: 0, de: 0 };
const pedidos: string[] = [];
ponerLector(async (i) => { pedidos.push(i); return new Uint8Array(readFileSync(new URL(`../../public/lexico-${i}.bin`, import.meta.url))); });

for (const i of IDIOMAS) {
  assert.equal(lenguaLista(i), null, "a language is not in memory until a work asks for it");
  const l = await cargarLengua(i), ctx = contextoDe(i, l), regla = new Map(l.reglas.map((r) => [r.id, r]));
  assert.equal(regla.size, l.reglas.length, `${i}: two rules have the same id`);
  assert(l.completa && lenguaLista(i) === l);
  const { correctas, incorrectas } = JSON.parse(readFileSync(new URL(`../../corpus-lengua/${i}.json`, import.meta.url), "utf8")) as { correctas: string[]; incorrectas: [string, string][] };
  assert(correctas.length >= 200 && incorrectas.length >= 100, `${i}: the measure needs more sentences`);
  const altas = correctas.filter((f) => revisar(f, "", l.reglas, ctx).some((h) => regla.get(h.regla)!.gravedad === "alta"));
  assert(altas.length <= FALSAS[i] && altas.length / correctas.length <= 0.03, `${i}: ${altas.length} correct sentences have a high notice:\n${altas.join("\n")}`);
  const familias = new Map<string, [number, number]>();
  for (const [f, frase] of incorrectas) {
    const [bien, todas] = familias.get(f) ?? [0, 0];
    familias.set(f, [bien + Number(revisar(frase, "", l.reglas, ctx).some((h) => regla.get(h.regla)!.familia === f)), todas + 1]);
  }
  for (const [f, [bien, todas]] of familias) assert(bien / todas >= 0.6, `${i}, ${f}: only ${bien} of ${todas} errors found`);
  // What the app shows: each rule finds its own example, and says nothing about the correct one.
  for (const r of l.reglas) {
    assert(r.porque.es && r.porque.en && r.ejemplo.mal && r.ejemplo.bien, `${i}, ${r.id}: it does not explain itself`);
    if (!r.idiomas.length || (r.idiomas.length > 1 && i !== "es") || r.id === "espacio-fino" || r.ejemplo.mal.endsWith("…")) continue; // the shared examples are in Spanish
    const de = (s: string) => revisar(s, "", [r], ctx);
    assert(de(r.ejemplo.mal).length, `${i}, ${r.id}: it does not find «${r.ejemplo.mal}»`);
    assert.deepEqual(de(r.ejemplo.bien), [], `${i}, ${r.id}: it flags «${r.ejemplo.bien}»`);
  }
}
assert.deepEqual(pedidos, [...IDIOMAS], "each lexicon is read one time");

// A language without its own rules has the typography, the double words and the repetitions, and it reads no file.
const it = await cargarLengua("it"), IT = contextoDe("it", it);
assert.equal(idiomaDe("it"), null);
assert.equal(idiomaDe("pt-BR"), "pt");
assert.deepEqual(revisar("Andò via, era era tardi .", "", it.reglas, IT).map((h) => h.regla), ["palabra-doble", "ED-TIPOGRAFIA"]);
assert.equal(pedidos.length, IDIOMAS.length);

// The correction that a rule gives makes the notice go away.
const es = await cargarLengua("es"), ES = contextoDe("es", es);
const arregla = (s: string, id: string) => { const h = revisar(s, "", es.reglas, ES).find((x) => x.regla === id); assert(h?.sug?.[0] !== undefined, `${id}: «${s}» has no correction`); return s.slice(0, h.from) + h.sug[0] + s.slice(h.to); };
assert.equal(arregla("Los niño corrían por la plaza.", "concordancia"), "Los niños corrían por la plaza.");
assert.equal(arregla("Me a dicho que no.", "ha-participio"), "Me ha dicho que no.");
assert.equal(arregla('Dijo "basta" y colgó.', "comillas"), "Dijo «basta» y colgó.");
assert.equal(arregla("Los vecinos dice que no.", "sujeto-verbo"), "Los vecinos dicen que no.");
// The style sheet decides: with «» chosen for the work, the other correct pair is a mistake.
const conHoja = contextoDe("es", es, { ...ES.estilo, fijas: true });
assert.equal(revisar("Dijo “basta” y colgó.", "", es.reglas, ES).length, 0);
assert.equal(revisar("Dijo “basta” y colgó.", "", es.reglas, conHoja)[0]?.regla, "comillas");
console.log("motor de lengua ok");
