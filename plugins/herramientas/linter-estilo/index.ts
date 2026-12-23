import type { ToolPlugin } from "../types";
import { decorar } from "../../../src/comun/decorar";
import { lint } from "../../../src/comun/linter";
import { enEspanol } from "../../../src/comun/texto";

// Clic en un tramo subrayado: menú con alternativas (sinónimos, forma activa, división de frases, correcciones).
export default {
  extensions: (host) => !enEspanol(host()) ? [] : [decorar("estilo", (t) => lint(t).map((s) => ({ from: s.from, to: s.to, class: "lint-" + s.tipo, title: s.msg, sug: s.sug })))],
} satisfies ToolPlugin;
