// Guards the design system. Run: node src/styles/tokens.test.ts
// 1. Only tokens.css has literal colours and layers. 2. Text has a contrast of 4.5:1 or more in every theme, light and dark.
import { readFileSync, readdirSync } from "node:fs";

const here = new URL("./", import.meta.url), errors: string[] = [];
const css = (f: string) => readFileSync(new URL(f, here), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

for (const f of readdirSync(here).filter((x) => x.endsWith(".css") && x !== "tokens.css")) {
  for (const line of css(f).split("\n")) {
    if (/#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(\s*\d/i.test(line)) errors.push(`${f}: literal colour: ${line.trim()}`);
    if (/z-index:\s*\d/.test(line)) errors.push(`${f}: literal layer: ${line.trim()}`);
    // SVG text is measured in units of the drawing, not of the interface.
    if (/font-size:\s*[\d.]+px/.test(line) && !/^\.(map|relato \.eje)/.test(line)) errors.push(`${f}: literal font size: ${line.trim()}`);
  }
}
// Each variable that a stylesheet reads must exist: a misspelled name fails without a message.
const tokens = css("tokens.css"), all = readdirSync(here).filter((x) => x.endsWith(".css")).map(css).join("\n");
const fromCode = ["--sidebar-w", "--editor-size", "--editor-width", "--editor-lh", "--editor-ls", "--editor-font", "--ui-scale", "--font", "--h"];
for (const v of new Set([...all.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))) if (!tokens.includes(`${v}:`) && !fromCode.includes(v)) errors.push(`unknown variable ${v}`);

type Vars = Record<string, string>;
const read = (selector: string): Vars => Object.fromEntries([...tokens.slice(tokens.indexOf(selector)).split("}")[0].matchAll(/(--[\w-]+):\s*(#[0-9a-f]{3,6});/gi)].map((m) => [m[1], m[2]]));
const light = read(":root {"), dark = { ...light, ...read(':root[data-theme="dark"]') };

const rgb = (hex: string) => (hex.length === 4 ? [...hex.slice(1)].map((c) => c + c) : hex.slice(1).match(/../g)!).map((c) => parseInt(c, 16));
const luminance = (c: number[]) => { const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: number[], b: number[]) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a: number[], b: number[], part: number) => a.map((v, i) => v * part + b[i] * (1 - part));

const map = readFileSync(new URL("../comun/lienzo.tsx", here), "utf8"), colours = map.match(/COLORES = \[(.*?)\]/)![1].match(/#[0-9a-f]{6}/g)!, share = Number(map.match(/\$\{c\} (\d+)%/)![1]) / 100;
function check(name: string, v: Vars) {
  const c = (k: string) => rgb(v[k]);
  const pair = (text: string, back: string, colour = c(back)) => { const n = contrast(c(text), colour); if (n < 4.5) errors.push(`${name}: ${text} on ${back} is ${n.toFixed(2)}:1`); };
  for (const back of ["--bg", "--panel", "--surface"]) for (const text of ["--text", "--muted", "--accent", "--success", "--warning", "--danger", "--info"]) pair(text, back);
  pair("--accent", "--accent-soft"); pair("--text", "--accent-soft"); pair("--on-accent", "--accent");
  // The words of the maps and of the plots: a colour of the list with the colour of the text (`tinta` in src/comun/lienzo.tsx).
  for (const x of colours) { const n = contrast(mix(rgb(x), c("--text"), share), c("--bg")); if (n < 4.5) errors.push(`${name}: ${x} in a map is ${n.toFixed(2)}:1`); }
  for (const k of ["--success", "--warning", "--danger", "--info"]) pair(k, k + "-soft", mix(c(k), c("--surface"), 0.12));
}
check("Shakes light", light);
check("Shakes dark", dark);
const themes = new URL("../../plugins/temas/", here);
for (const f of readdirSync(themes)) for (const t of JSON.parse(readFileSync(new URL(f, themes), "utf8")).themes) {
  check(`${t.name} light`, { ...light, ...t.light });
  check(`${t.name} dark`, { ...dark, ...t.dark });
}
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("tokens ok");
