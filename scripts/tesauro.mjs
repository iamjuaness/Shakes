// Convierte el tesauro de LibreOffice (OpenThesaurus es, Marcelo Garrone, LGPL 2.1) al formato de Shakes:
// una línea por palabra, «palabra|sinónimo,sinónimo;otro sentido,…». Los sentidos van en el orden del original.
// Origen: https://github.com/LibreOffice/dictionaries/tree/master/es (th_es_v2.dat, ISO-8859-1).
// Uso: node scripts/tesauro.mjs ruta/th_es_v2.dat   → public/tesauro-es.txt
import { readFileSync, writeFileSync } from "node:fs";

const [entrada] = process.argv.slice(2);
if (!entrada) throw new Error("uso: node scripts/tesauro.mjs th_es_v2.dat");
const lineas = readFileSync(entrada, "latin1").split(/\r?\n/).slice(1); // la 1.ª es la codificación
const limpia = (s) => s.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
const out = ["# Tesauro de español: OpenThesaurus es (Marcelo Garrone), versión de LibreOffice. Licencia LGPL 2.1: https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html"];
for (let i = 0; i < lineas.length; ) {
  if (!lineas[i]) { i++; continue; }
  const [cabeza, n] = [lineas[i].slice(0, lineas[i].lastIndexOf("|")), Number(lineas[i].slice(lineas[i].lastIndexOf("|") + 1))];
  const palabra = limpia(cabeza).toLowerCase();
  const sentidos = lineas.slice(i + 1, i + 1 + n).map((l) => [...new Set(l.split("|").slice(1).map(limpia).filter((s) => s && s.toLowerCase() !== palabra && !/[|,;]/.test(s)))].join(",")).filter(Boolean);
  i += 1 + n;
  if (palabra && sentidos.length) out.push(`${palabra}|${sentidos.join(";")}`);
}
writeFileSync("public/tesauro-es.txt", out.join("\n") + "\n");
console.log(`public/tesauro-es.txt: ${out.length - 1} palabras`);
