// Ejecutar: node src/sha256.test.ts
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sha256Texto } from "./sha256.ts";

for (const t of ["", "abc", "ñandú ✓", "x".repeat(55), "x".repeat(56), "x".repeat(64), "x".repeat(1000)])
  assert.equal(sha256Texto(t), createHash("sha256").update(t).digest("hex"), JSON.stringify(t.slice(0, 12)));
console.log("sha256 ok");
