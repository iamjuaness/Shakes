// Genera latest.json (lo que consulta el actualizador firmado) con el instalador de Windows y el paquete de Mac
// que haya en la carpeta, cada uno con su firma .sig. Uso en CI: node scripts/latest-json.mjs v1.2.3 <carpeta>
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const [etiqueta, carpeta = "src-tauri/target/release/bundle/nsis"] = process.argv.slice(2);
const archivos = readdirSync(carpeta);
const url = (f) => `https://github.com/iamjuaness/Shakes/releases/download/${etiqueta}/${encodeURIComponent(f)}`;
const firmado = (re) => archivos.find((f) => re.test(f) && archivos.includes(f + ".sig"));
const entrada = (f) => ({ signature: readFileSync(`${carpeta}/${f}.sig`, "utf8"), url: url(f) });

const platforms = {};
const exe = firmado(/-setup\.exe$/);
if (exe) platforms["windows-x86_64"] = entrada(exe);
const mac = firmado(/\.app\.tar\.gz$/); // universal: vale para Intel y Apple Silicon
if (mac) platforms["darwin-x86_64"] = platforms["darwin-aarch64"] = entrada(mac);
if (!etiqueta || !Object.keys(platforms).length) throw new Error("falta la etiqueta o ningún instalador firmado");
writeFileSync(`${carpeta}/latest.json`, JSON.stringify({ version: etiqueta.replace(/^v/, ""), notes: "Ver CHANGELOG.md", pub_date: new Date().toISOString(), platforms }, null, 2));
console.log("latest.json listo:", Object.keys(platforms).join(", "));
