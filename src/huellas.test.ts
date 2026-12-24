// PRI-03 (F64). Run: node src/huellas.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HUELLAS, NoCoincide, comprobado } from "./huellas.ts";

const codigos = readFileSync("src/lenguas.ts", "utf8").match(/SPELL_LANGS = \("([^"]+)"/)![1].split(" ");
assert.deepEqual(Object.keys(HUELLAS).sort(), codigos.sort(), "each language of the list has its version and its hashes");
for (const [c, x] of Object.entries(HUELLAS)) assert.match(x, /^\d+\.\d+\.\d+(?: [\w+/]{43}=){2}$/, c);

// The five that come with the app are the published ones: the table and the packages say the same.
for (const c of ["es", "en", "pt", "fr", "de"]) for (const [i, x] of (["aff", "dic"] as const).entries()) {
  const datos = new Uint8Array(readFileSync(`node_modules/dictionary-${c}/index.${x}`));
  assert.equal((await comprobado(c, i as 0 | 1, datos)).length, new TextDecoder().decode(datos).length);
  datos[datos.length >> 1] ^= 1; // one bit
  await assert.rejects(comprobado(c, i as 0 | 1, datos), NoCoincide);
}
console.log("huellas ok");
