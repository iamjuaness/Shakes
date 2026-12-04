// Analiza los instaladores en VirusTotal antes de publicar la release: sube cada archivo, espera el resultado de
// unos 70 antivirus y añade una tabla con el enlace a cada informe al final de las notas de la release.
// Falla (y la release no se publica) si MAX o más antivirus marcan un archivo; 1 o 2 suelen ser falsos positivos
// de apps sin firmar y solo se avisan. Uso en CI: VT_API_KEY=… node scripts/virustotal.mjs RELEASE_NOTES.md archivo…
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { basename } from "node:path";

const KEY = process.env.VT_API_KEY;
const [notas, ...archivos] = process.argv.slice(2);
const MAX = 3;
const ESPERA = 16_000; // API gratuita: 4 consultas por minuto
const API = "https://www.virustotal.com/api/v3";
if (!KEY || !notas || !archivos.length) throw new Error("uso: VT_API_KEY=… node scripts/virustotal.mjs notas.md archivo…");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function vt(ruta, init = {}) {
  await sleep(ESPERA);
  const r = await fetch(ruta.startsWith("https://") ? ruta : API + ruta, { ...init, headers: { "x-apikey": KEY, ...init.headers } });
  if (!r.ok) throw new Error(`VirusTotal ${r.status}: ${await r.text()}`);
  return r.json();
}

const filas = [];
let bloquear = false;
for (const f of archivos) {
  const datos = readFileSync(f), nombre = basename(f);
  const sha = createHash("sha256").update(datos).digest("hex");
  const form = new FormData();
  form.append("file", new Blob([datos]), nombre);
  const destino = datos.length > 32 * 1024 * 1024 ? (await vt("/files/upload_url")).data : "/files"; // >32 MB: URL aparte
  const { data: { id } } = await vt(destino, { method: "POST", body: form });
  let a;
  for (let i = 0; i < 40 && a?.data.attributes.status !== "completed"; i++) a = await vt(`/analyses/${id}`);
  if (a.data.attributes.status !== "completed") throw new Error(`${nombre}: VirusTotal no terminó el análisis a tiempo`);
  const s = a.data.attributes.stats;
  const marcan = s.malicious + s.suspicious, total = marcan + s.undetected + s.harmless;
  if (marcan >= MAX) bloquear = true;
  const icono = marcan === 0 ? "✅" : marcan < MAX ? "⚠️" : "❌";
  filas.push(`| \`${nombre}\` | ${icono} ${marcan} de ${total} antivirus lo marcan | [informe](https://www.virustotal.com/gui/file/${sha}) |`);
  console.log(`${nombre}: ${marcan}/${total} · https://www.virustotal.com/gui/file/${sha}`);
}

const tabla = `\n\n### 🛡 Análisis en VirusTotal\n\n| Archivo | Resultado | |\n|---|---|---|\n${filas.join("\n")}\n`;
appendFileSync(notas, tabla);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, tabla);
if (bloquear) { console.error(`❌ ${MAX} o más antivirus marcan algún archivo: la release no se publica. Revisa los informes.`); process.exit(1); }
