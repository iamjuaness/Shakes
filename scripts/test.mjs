// Ejecuta las pruebas en paralelo: cada archivo *.test.ts de src y plugins, y la de interfaz.
// Uso: npm test [filtro]. El filtro es una expresión regular sobre la ruta.
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";

const buscar = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? buscar(`${dir}/${e.name}`) : e.name.endsWith(".test.ts") ? [`${dir}/${e.name}`] : []));
const filtro = new RegExp(process.argv[2] ?? "");
// La de interfaz tarda más que todas las demás juntas: empieza la primera.
const cola = ["scripts/ui.test.mjs", "scripts/ida-vuelta.mjs", ...buscar("src"), ...buscar("plugins")].filter((f) => filtro.test(f));
if (!cola.length) { console.error("Ningún archivo de prueba coincide con el filtro."); process.exit(1); }

const total = cola.length, fallos = [];
const correr = (f) => new Promise((fin) => {
  const p = spawn(process.execPath, [f], { stdio: ["ignore", "pipe", "pipe"], timeout: 180_000 });
  let salida = "";
  for (const s of [p.stdout, p.stderr]) s.setEncoding("utf8").on("data", (d) => (salida += d));
  p.on("error", (e) => (salida += String(e)));
  // La salida de cada archivo se imprime entera al terminar: en paralelo se mezclaría.
  p.on("close", (codigo, senal) => {
    if (codigo !== 0) { fallos.push(f); console.error(`\n✗ ${f}${senal ? ` (${senal}: más de 180 s)` : ""}\n${salida}`); }
    else console.log(`✓ ${f}`);
    fin();
  });
});
const obrero = async () => { while (cola.length) await correr(cola.shift()); };
await Promise.all(Array.from({ length: Math.min(availableParallelism(), total) }, obrero));
if (fallos.length) { console.error("Fallan:", fallos.join(", ")); process.exit(1); }
console.log(`Todas las pruebas pasan (${total} archivos).`);
