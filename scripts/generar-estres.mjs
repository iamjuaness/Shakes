// The long books of the measures of speed (REN-08): 100 000, 300 000 and 500 000 words. The text is not real, and it is always the same.
// Use: node scripts/generar-estres.mjs   writes corpus/estres/estres-<words>.shks. That folder is not in the repository.
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { newProject } from "../src/tree.ts";
import { serializar } from "../src/core/format/archivo.ts";

export const TAMANOS = [100_000, 300_000, 500_000];
const VOCABULARIO = "el la de que y en un se no por con su para como más pero sus este porque esta entre cuando muy sin sobre también hasta hay donde quien desde todo durante uno contra otros ese ellos antes algunos unos otro casa noche tiempo puerta mano agua calle voz luz ojos Elena Mateo".split(" ");

// Chapters of 3000 words in 60 paragraphs, with dialogue and italics, and 50 cards. `extra`: more data of the project.
export function libroLargo(palabras, extra = {}) {
  let azar = 7;
  const palabra = () => VOCABULARIO[(azar = (azar * 48271) % 2147483647) % VOCABULARIO.length];
  const parrafo = (i) => `<p>${i % 3 ? "" : "—"}${Array.from({ length: 50 }, (_, k) => (k === 20 ? `<em>${palabra()}</em>` : palabra())).join(" ")}.</p>`;
  const capitulo = (i) => ({ id: `c${i}`, kind: "chapter", title: `Capítulo ${i + 1}`, content: Array.from({ length: 60 }, (_, k) => parrafo(k)).join(""), children: [] });
  const children = Array.from({ length: Math.max(1, Math.round(palabras / 3000)) }, (_, i) => capitulo(i));
  const cards = ["Elena", "Mateo", ...Array.from({ length: 48 }, (_, i) => `Personaje ${i}`)].map((name, i) => ({ id: `f${i}`, type: "character", name, notes: "" }));
  return { book: { id: "b", kind: "book", title: "Libro largo", children }, cards, versions: [], log: {}, goal: 0, dailyGoal: 0, ext: {}, last: "c0", ...extra };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  mkdirSync("corpus/estres", { recursive: true });
  for (const n of TAMANOS) {
    const texto = await serializar({ ...newProject("book", "Libro largo"), ...libroLargo(n) }, 1);
    writeFileSync(`corpus/estres/estres-${n}.shks`, texto);
    console.log(`corpus/estres/estres-${n}.shks: ${(texto.length / 1e6).toFixed(1)} MB`);
  }
}
