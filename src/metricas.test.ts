// Run: node src/metricas.test.ts
import assert from "node:assert/strict";
import { FORMULAS, avisos, formulaDe, frases, metricas, nivel, silabas } from "./metricas.ts";

const CASOS: Record<string, Record<string, number>> = {
  es: { casa: 2, había: 3, poeta: 3, tierra: 2, guerra: 2, quien: 1, agua: 2, país: 2, aéreo: 4, y: 1, murciélago: 4, ciudad: 2, pingüino: 3, leer: 2 },
  pt: { casa: 2, coração: 3, mãe: 1, avós: 2, quero: 2, saúde: 3, muito: 2, ideia: 3, noite: 2, não: 1 },
  fr: { maison: 2, table: 1, école: 2, été: 2, théâtre: 2, beau: 1, amie: 2, porte: 1, les: 1, histoire: 2, femmes: 1, naïf: 2 },
  de: { Haus: 1, Theater: 3, Familie: 3, Straße: 2, schön: 1, kleine: 2, Freundin: 2, Museum: 3, Bier: 1 },
  en: { house: 1, table: 2, walked: 1, wanted: 2, beautiful: 3, the: 1, idea: 3, made: 1, people: 2, water: 2, year: 1, horses: 2, makes: 1, radio: 3, nation: 2 },
};
const fallos = Object.entries(CASOS).flatMap(([l, ws]) => Object.entries(ws).filter(([w, n]) => silabas(w, l) !== n).map(([w, n]) => `${l} ${w}: ${silabas(w, l)} (${n})`)), total = Object.values(CASOS).reduce((n, x) => n + Object.keys(x).length, 0);
assert.ok(fallos.length <= total * 0.1, `syllables: ${fallos.join(", ")}`);

// The formulas, with numbers that a person can check: 10 words for each sentence and 2 syllables for each word
assert.deepEqual(Object.entries(FORMULAS).map(([l, f]) => [l, Math.round(f.de(10, 2) * 1000) / 1000]), [["es", 72.235], ["en", 27.485], ["fr", 49.65], ["de", 53], ["pt", 69.485]]);
assert.equal(formulaDe("it"), null, "a language without a formula shows nothing");
assert.deepEqual([nivel(20, "es"), nivel(60, "es-MX"), nivel(95, "es"), nivel(40, "en")], [1, 3, 5, 2]);

assert.deepEqual(frases("—¿Vienes? —dijo Ana—. No sé. Son 3.5 km… Vale."), ["—¿Vienes? —dijo Ana—.", "No sé.", "Son 3.5 km…", "Vale."]);
const de = (html: string, lang = "es") => metricas({ content: html }, lang);
{
  const m = de("<p>—Hola —dijo Ana—. ¿Vienes?</p><p>Ana salió. Ana corrió. Ana cayó. El perro ladró toda la noche.</p><p></p>");
  assert.deepEqual([m.palabras, m.dialogo, m.parrafo, m.frase, m.igualInicio, m.igualLargo, m.variedad], [16, 13, { mediana: 12, p90: 12, max: 12 }, { mediana: 2, p90: 6, max: 6 }, 1, 1, null]);
  assert.ok(m.legible! > 80);
  assert.equal(de("<p>Ciao a tutti.</p>", "it").legible, null);
  assert.deepEqual([de("").palabras, de("").legible], [0, null]);
  assert.equal(de(`<p>${"uno dos tres cuatro ".repeat(250)}</p>`).variedad, 4);
}
{
  const corto = de("<p>Fin.</p>"), normal = de(`<p>${"Ana salió de casa y vio la calle vacía. Llovía. ".repeat(30)}</p>`), cero = { estilo: 0, narrativa: 0 };
  assert.deepEqual(avisos([{ m: normal, porMil: cero }, { m: normal, porMil: { estilo: 50, narrativa: 9 } }, { m: corto, porMil: cero }, { m: de(""), porMil: cero }]).map((x) => x.map((a) => a.en.slice(0, 11))), [[], ["More tellin", "Many style "], ["Much shorte"], ["Empty."]]);
}
console.log("métricas ok");
