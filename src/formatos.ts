// Puro: Fountain (y LaTeX, en latex.ts) a partir del libro, la saga o el universo. (HTML y PDF salen del exportador de la app.)
// Los niveles son relativos a la raíz exportada: un libro suelto empieza en partes; una saga, en libros; un universo, en sagas.
// Los metadatos (autor, año, sinopsis) salen en la portada; la imagen de portada no cabe en estos formatos de texto.
import { level, lineaMeta } from "./tree.ts";
import type { Node } from "./tree.ts";
import { paras } from "../plugins/herramientas/_comun/texto.ts";
import { fountain } from "../plugins/herramientas/guion/guion.ts";

export function toFountain(root: Node): string {
  if (root.kind === "script") return fountain(root); // un guion conserva sus elementos (personaje, diálogo, acotación…)
  const rel = (n: Node) => level[n.kind] - level[root.kind];
  const walk = (n: Node): string[] =>
    n.kind === "scene"
      ? [`.${n.title.toUpperCase()}`, ...paras(n.content)]
      : n.kind === "chapter"
      ? [`${"#".repeat(Math.min(Math.max(rel(n), 1), 6))} ${n.title}`, ...paras(n.content, "===")]
      : [
          `${"#".repeat(Math.min(Math.max(rel(n), 1), 6))} ${n.title}`,
          ...(n.meta?.blurb ? [`= ${n.meta.blurb.replace(/\n+/g, " ")}`] : []),
          ...(n.meta && lineaMeta(n.meta) ? [`[[${lineaMeta(n.meta)}]]`] : []),
          ...n.children.flatMap(walk),
        ];
  const m = root.meta ?? {};
  return [
    `Title: ${root.title}`,
    ...(m.author ? [`Author: ${m.author}`] : []),
    "Draft date: " + (m.year || new Date().toLocaleDateString("sv")),
    ...(m.blurb ? [`Notes: ${m.blurb.replace(/\n+/g, " ")}`] : []),
  ].join("\n") + "\n\n" + root.children.flatMap(walk).join("\n\n"); // la portada de Fountain acaba en la primera línea en blanco
}

export { toLatex } from "./latex.ts";
