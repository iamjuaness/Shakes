// node src/importar.test.ts
import assert from "node:assert/strict";
import { mdBloques } from "./importar.ts";

assert.deepEqual(mdBloques("# Uno\n## Dos\n###\tTres").map((b) => [b.t, b.n]), [["Uno", 1], ["Dos", 2], ["Tres", 3]], "nivel = nº de #");
console.log("importar ok");
