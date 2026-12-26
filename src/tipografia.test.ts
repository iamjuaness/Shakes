import assert from "node:assert/strict";
import { alTeclear, corregir, estiloDe } from "./tipografia.ts";

// Writes a text letter by letter, as the editor does.
const escribir = (s: string, idioma: string, ext?: Record<string, any>) => {
  const e = estiloDe(idioma, ext);
  let out = "";
  for (const c of s) { const r = alTeclear(out, c, e); out = r ? out.slice(0, out.length - r.borrar) + r.texto : out + c; }
  return out;
};
const casos: [idioma: string, tecleado: string, sale: string][] = [
  ["es", 'Dijo "hola" y se fue', "Dijo «hola» y se fue"],
  ["es", '"Leyó "El faro" ayer"', "«Leyó “El faro” ayer»"],
  ["es", "-Hola -dijo", "—Hola -dijo"],
  ["es", '-"El faro"', "—«El faro»"],
  ["es", "--Hola --dijo Ana--. Ya...", "—Hola —dijo Ana—. Ya…"],
  ["es", "- uno", "- uno"], // the list of the editor
  ["es", "a---b ....", "a—-b …."],
  ["en", `"It's 'fine'," she said--"really"...`, "“It’s ‘fine’,” she said—“really”…"],
  ["en", "-Hi", "-Hi"],
  ["en", '"But--" she said', "“But—” she said"],
  ["en", "the dogs' bowl", "the dogs’ bowl"],
  ["pt-BR", '-Olá "mundo"', "—Olá “mundo”"],
  ["fr", 'Il dit "non"! Vraiment ? Oui: 12:30; http://a.fr?b', "Il dit «\u00a0non\u00a0»\u202f! Vraiment\u202f? Oui\u00a0: 12:30\u202f; http://a.fr?b"],
  ["fr", "Quoi?!", "Quoi\u202f?!"],
  ["de", `"Er sagte 'ja.'" -- geht's`, "„Er sagte ‚ja.‘“ – geht’s"],
  ["ru", '"да" -- ну...', '"да" — ну…'], // only the dash and the ellipsis
];
for (const [idioma, tecleado, sale] of casos) assert.equal(escribir(tecleado, idioma), sale, `${idioma}: ${tecleado}`);
assert.equal(escribir('"uno "dos" tres"', "es", { tipografia: { comillas: "“”", internas: "‘’" } }), "“uno ‘dos’ tres”", "the style sheet decides");
assert.equal(escribir("-Hola", "es", { tipografia: { dialogo: "" } }), "-Hola");
assert.equal(estiloDe("es", { tipografia: { comillas: "xx", dialogo: 3 } }).comillas, "«»", "a value that is not possible");

const bien = (s: string, idioma: string, ext?: Record<string, any>) => corregir(s, estiloDe(idioma, ext)).reduceRight((x, { ini, fin, por }) => x.slice(0, ini) + por + x.slice(fin), s);
const masa: [string, string, string][] = [
  ["es", '- Hola "Ana" -dijo él-. ¿Y... "el "gran" faro"?', "—Hola «Ana» —dijo él—. ¿Y… «el “gran” faro»?"],
  ["es", "“Hola”, dijo. „No“.", "«Hola», dijo. «No»."],
  ["es", "Un perro - el suyo - ladra. 3 - 2 = 1, físico-químico, 1990-1995", "Un perro — el suyo — ladra. 3 - 2 = 1, físico-químico, 1990-1995"],
  ["es", "Vino -- tarde ---", "Vino — tarde ---"],
  ["es", "»sigue la cita»", "»sigue la cita»"],
  ["es", "—Hola —dijo.", "—Hola —dijo."],
  ["en", `"It's 'fine'," he said. In '90s style`, "“It’s ‘fine’,” he said. In ’90s style"],
  ["en", "«Hi»", "“Hi”"],
  ["fr", "- Bonjour! «Oui» ou « non »: 12:30 http://a.fr?b", "— Bonjour\u202f! «\u00a0Oui\u00a0» ou «\u00a0non\u00a0»\u00a0: 12:30 http://a.fr?b"],
  ["fr", "Déjà\u202f! Oui\u00a0: non", "Déjà\u202f! Oui\u00a0: non"],
  ["de", `"Ja", sagte er. "Er sagte "nein"."`, "„Ja“, sagte er. „Er sagte ‚nein‘.“"],
];
for (const [idioma, s, sale] of masa) {
  assert.equal(bien(s, idioma), sale, `${idioma}: ${s}`);
  assert.equal(bien(sale, idioma), sale, `the second time nothing changes: ${sale}`);
}
console.log("tipografia ok");
