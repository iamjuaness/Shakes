// Measures the language rules (LEN-04): node scripts/medir-lengua.mjs [languages] [--ud=folder] [--ver=rule or family] [--todo]
// It reads the sentences of corpus-lengua/. With --ud, it also reads the correct sentences of Universal Dependencies (*.conllu).
import { readFileSync, readdirSync } from "node:fs";
import { cargarLengua, contextoDe, ponerLector } from "../src/lengua/idiomas.ts";
import { revisar } from "../src/lengua/motor.ts";

const args = process.argv.slice(2), op = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const idiomas = args.filter((a) => !a.startsWith("--")), ver = op("ver"), ud = op("ud"), todo = args.includes("--todo");
ponerLector(async (i) => new Uint8Array(readFileSync(`public/lexico-${i}.bin`)));
const pct = (a, b) => `${((100 * a) / (b || 1)).toFixed(1)} %`;
const marca = (f, h) => `${f.slice(0, h.from)}[${f.slice(h.from, h.to)}]${f.slice(h.to)}`;

for (const i of idiomas.length ? idiomas : ["es", "en", "pt", "fr", "de"]) {
  const l = await cargarLengua(i), ctx = contextoDe(i, l), regla = new Map(l.reglas.map((r) => [r.id, r]));
  const { correctas, incorrectas } = JSON.parse(readFileSync(`corpus-lengua/${i}.json`, "utf8"));
  const deCorpus = correctas.map((f) => [f, revisar(f, "", l.reglas, ctx)]);
  const altas = deCorpus.filter(([, h]) => h.some((x) => regla.get(x.regla).gravedad === "alta"));
  const medias = deCorpus.filter(([, h]) => h.some((x) => regla.get(x.regla).gravedad === "media"));
  console.log(`\n== ${i}: ${correctas.length} correct, ${altas.length} with a high notice (${pct(altas.length, correctas.length)}), ${medias.length} with a medium one`);
  for (const [f, h] of [...new Set([...altas, ...medias])]) for (const x of h) if (regla.get(x.regla).gravedad !== "baja") console.log(`   false ${x.regla}: ${marca(f, x)}`);
  const fam = {};
  for (const [familia, f] of incorrectas) {
    const h = revisar(f, "", l.reglas, ctx).filter((x) => regla.get(x.regla).familia === familia), t = (fam[familia] ??= [0, 0, []]);
    t[1]++;
    if (h.length) t[0]++; else t[2].push(f);
  }
  for (const [f, [a, b, no]] of Object.entries(fam)) { console.log(`   ${f}: ${a}/${b} (${pct(a, b)})`); if (a / b < 0.6 || todo) for (const x of no) console.log(`      miss: ${x}`); }
  if (ud) {
    const frases = readdirSync(ud).filter((f) => f.startsWith(`${i}_`) && f.endsWith(".conllu")).flatMap((f) => [...readFileSync(`${ud}/${f}`, "utf8").matchAll(/^# text = (.+)$/gm)].map((m) => m[1]));
    const n = {}, alta = new Set(), t0 = performance.now();
    for (const f of frases) for (const x of revisar(f, "", l.reglas, ctx)) { (n[x.regla] ??= []).push(marca(f, x)); if (regla.get(x.regla).gravedad === "alta") alta.add(f); }
    console.log(`   UD: ${frases.length} sentences, ${alta.size} with a high notice (${pct(alta.size, frases.length)}), ${(performance.now() - t0).toFixed(0)} ms`);
    for (const [id, m] of Object.entries(n).sort((a, b) => b[1].length - a[1].length)) {
      const g = regla.get(id);
      if (g.gravedad === "baja") continue;
      console.log(`     ${id} (${g.gravedad}): ${m.length}`);
      if (ver === id || ver === g.familia || ver === "todas") for (const x of m.slice(0, 25)) { const c = x.indexOf("["); console.log(`        ${x.slice(Math.max(0, c - 50), c + 70)}`); }
    }
  }
}
