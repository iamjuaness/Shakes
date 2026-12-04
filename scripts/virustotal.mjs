// Analiza los instaladores en VirusTotal antes de publicar la release: sube cada archivo, espera el resultado de
// unos 70 antivirus y añade una tabla con el enlace a cada informe al final de las notas de la release.
// Falla (y la release no se publica) si MAX o más antivirus marcan un archivo con una firma concreta. Las detecciones
// por aprendizaje automático o heurística («Wacatac.B!ml», «grayware_confidence_60%», «Unsafe») no bloquean: son los
// falsos positivos típicos de una app nueva sin historial. Se avisan en la tabla con su motor y su resultado.
// Uso en CI: VT_API_KEY=… node scripts/virustotal.mjs RELEASE_NOTES.md archivo…
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { basename } from "node:path";

const KEY = process.env.VT_API_KEY;
const [notas, ...archivos] = process.argv.slice(2);
const MAX = 3;
// Resultado o motor de tipo ML/heurístico: no prueba nada por sí solo.
const ML = /!ml\b|\bml\b|confidence|grayware|^unsafe$|^malicious$|heur|generic|\bai\b|score/i;
const esML = (motor, resultado) => ML.test(resultado ?? "") || /\bml\b|static/i.test(motor);
// Casos reales del análisis de la 1.1.0 (ML) frente a firmas concretas.
for (const [m, r] of [["Microsoft", "Trojan:Script/Wacatac.B!ml"], ["CrowdStrike Falcon", "Win/grayware_confidence_60% (D)"], ["Arctic Wolf", "Unsafe"], ["SecureAge", "Malicious"], ["Acronis (Static ML)", "Suspicious"]]) assert.ok(esML(m, r), `${m}: ${r} es ML`);
for (const [m, r] of [["Kaspersky", "Trojan.Win32.Agent.abcd"], ["ESET-NOD32", "a variant of Win32/Kryptik.HXYZ"]]) assert.ok(!esML(m, r), `${m}: ${r} es firma`);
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
  const marcas = Object.entries(a.data.attributes.results ?? {}).filter(([, r]) => r.category === "malicious" || r.category === "suspicious");
  const firmes = marcas.filter(([motor, r]) => !esML(motor, r.result));
  const marcan = s.malicious + s.suspicious, total = marcan + s.undetected + s.harmless;
  if (firmes.length >= MAX) bloquear = true;
  const icono = marcan === 0 ? "✅" : firmes.length < MAX ? "⚠️" : "❌";
  const detalle = marcas.length ? ` (${marcas.map(([m, r]) => `${m}: ${r.result}${esML(m, r.result) ? " · ML" : ""}`).join("; ")})` : "";
  filas.push(`| \`${nombre}\` | ${icono} ${marcan} de ${total} antivirus lo marcan${detalle} | [informe](https://www.virustotal.com/gui/file/${sha}) |`);
  console.log(`${nombre}: ${marcan}/${total} (${firmes.length} con firma concreta) · https://www.virustotal.com/gui/file/${sha}`);
}

const tabla = `\n\n### 🛡 Análisis en VirusTotal\n\n| Archivo | Resultado | |\n|---|---|---|\n${filas.join("\n")}\n`;
appendFileSync(notas, tabla);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, tabla);
if (bloquear) { console.error(`❌ ${MAX} o más antivirus marcan algún archivo con una firma concreta (no ML): la release no se publica. Revisa los informes.`); process.exit(1); }
