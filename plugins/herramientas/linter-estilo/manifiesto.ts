import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "linter-estilo", version: "1.2.2", zona: "editar",
  nombre: { es: "Linter de estilo", en: "Style linter" },
  descripcion: {
    es: "Subraya adverbios en -mente, voz pasiva y frases de más de 40 palabras, en vivo.",
    en: "Underlines adverbs in -mente, the passive voice and sentences of more than 40 words while you write. For books in Spanish.",
  },
  permisos: [],
} satisfies Manifiesto;
