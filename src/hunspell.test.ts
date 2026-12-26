// The calculated dictionary gives the same answers as `nspell`, which writes the list of all the forms. Run: node src/hunspell.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import nspell from "nspell";
import { abrirDiccionario } from "./hunspell.ts";

type Tabla = { data: Record<string, string[] | undefined> };
const iguales = (aff: string, dic: string, cada = 1) => {
  const a = nspell(aff, dic), b = abrirDiccionario(aff, dic), formas = Object.keys((a as any as Tabla).data);
  const x = (s: unknown, w: string) => (s as Tabla).data[w]?.slice().sort().join();
  for (let i = 0; i < formas.length; i += cada) {
    const w = formas[i], k = i % (w.length + 1); // each form, and three words near it that can be wrong
    for (const y of [w, w.slice(0, k) + "e" + w.slice(k), w.slice(0, k) + w.slice(k + 1), w + formas[(i * 7) % formas.length].slice(-2)]) assert.equal(x(b, y), x(a, y), y);
  }
  return { a, b, n: formas.length };
};

// Each kind of rule: conditions, two endings, a beginning with an ending, an ending that opens the door to a beginning, a word that needs an
// ending, a word for compounds, and the same word two times.
{
  const aff = ["SET UTF-8", "TRY abc", "NEEDAFFIX N", "ONLYINCOMPOUND O", "FORBIDDENWORD F", "COMPOUNDMIN 2", "COMPOUNDRULE 1", "COMPOUNDRULE C*D",
    "PFX R Y 1", "PFX R 0 re .", "PFX S N 1", "PFX S 0 sub [^b]", "PFX L Y 2", "PFX L 0 l' [aeiou]", "PFX L a l'A a",
    "SFX V Y 3", "SFX V ar o ar", "SFX V ar aba/P [^c]ar", "SFX V car que car", "SFX P Y 1", "SFX P 0 mos/L .", "SFX G Y 2", "SFX G 0 - .", "SFX G 0 n/R e"].join("\n");
  const { a, b } = iguales(aff, ["11", "cantar/VR", "tocar/VS", "andar/VL", "beta/N", "beta/NG", "solo/O", "no/F", "uno/C", "dos/D", "casa/G", "casa/S", "nube/GL"].join("\n"));
  for (const [w, ok] of Object.entries({ canto: true, recanto: true, recantabamos: true, "l'andabamos": true, "l'ando": true, toque: true, tocaba: false, subtocar: true, subbeta: false, beta: false, "beta-": true, solo: false, no: false, unounodos: true, renuben: true, nada: false })) {
    assert.equal(b.correct(w), a.correct(w), w);
    assert.equal(b.correct(w), ok, w);
  }
}

// The real ones. French and Spanish: the full comparison took one minute, and it was done by hand (block 15).
const leer = (c: string) => ["aff", "dic"].map((x) => readFileSync(`node_modules/dictionary-${c}/index.${x}`, "utf8")) as [string, string];
const en = iguales(...leer("en"), 7), de = iguales(...leer("de"), 101);
assert.ok(en.n > 100_000 && de.n > 400_000);
for (const [d, w] of [[en, "hoouse"], [en, "recieve"], [de, "Strase"]] as const) assert.deepEqual(d.b.suggest(w), d.a.suggest(w));

// `nspell` does not end with this one.
const t = performance.now(), pt = abrirDiccionario(...leer("pt"));
for (const w of ["casa", "livros", "fizeram", "Lisboa", "coração", "dá-lo", "cantaríamos"]) assert.ok(pt.correct(w), w);
for (const w of ["cassinhaz", "fizerão", "coraçao", "xqzt"]) assert.ok(!pt.correct(w), w);
assert.equal(pt.suggest("coraçao")[0], "coração");
assert.ok(performance.now() - t < 20_000, "it opens in seconds");
console.log("hunspell ok");
