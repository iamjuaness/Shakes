// The lexicon files and their reader (LEN-03). Run: node src/lengua/lexico.test.ts
import assert from "node:assert";
import { readFileSync, statSync } from "node:fs";
import { ADJETIVO, CELDAS, FP, FS, INFINITIVO, MP, MS, NOMBRE, P1S, P2S, P3P, P3S, PARTICIPIO, abrir } from "./lexico.ts";
import { IDIOMAS, type Idioma } from "./motor.ts";

const ruta = (i: string) => new URL(`../../public/lexico-${i}.bin`, import.meta.url);
const lex = Object.fromEntries(IDIOMAS.map((i) => [i, abrir(new Uint8Array(readFileSync(ruta(i))))])) as Record<Idioma, (s: string) => number>;
for (const i of IDIOMAS) {
  assert(statSync(ruta(i)).size < 700_000, `${i}: the file is too large to download for one work`);
  assert.equal(lex[i]("xqzw"), 0);
  assert.equal(lex[i](""), 0);
  assert.equal(lex[i]("漢字"), 0, "a letter that the file does not have");
}
const es = lex.es;
assert.equal(es("casa") & CELDAS, FS);
assert.equal(es("niños") & CELDAS, MP);
assert(es("casa") & NOMBRE && es("casa") & P3S, "«casa» is a noun and a verb: the rules must see the two readings");
assert.equal(es("blancas") & CELDAS, FP);
assert(es("blancas") & ADJETIVO && es("cansado") & PARTICIPIO && es("correr") & INFINITIVO);
assert(es("dicen") & P3P && !(es("dicen") & P3S) && es("sabes") & P2S);
assert.equal(es("cas"), 0, "the start of a word is not a word");
assert.equal(lex.pt("meninos") & CELDAS, MP);
assert(lex.fr("parlent") & P3P && lex.fr("chevaux") & MP);
assert(lex.de("Hund") & NOMBRE && !lex.de("hund"), "German keeps the capital letter of the noun");
assert(lex.de("gehe") & P1S && !(lex.de("geht") & P1S));
assert(lex.en("children") & MP && !(lex.en("children") & MS) && lex.en("goes") & P3S);
assert.throws(() => abrir(new Uint8Array(readFileSync(new URL("../../package.json", import.meta.url)))), "a file that is not a lexicon must not open");
console.log("léxico ok");
