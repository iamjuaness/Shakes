import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "resumen-escenas", version: "1.3.0", zona: "planificar",
  nombre: { es: "Resumen de escenas", en: "Scene summaries" },
  descripcion: {
    es: "Rellena las sinopsis vacías de la escaleta con las primeras frases de cada escena.",
    en: "Fills the empty synopses of the outline with the first sentences of each scene.",
  },
  permisos: ["leer", "texto"],
} satisfies Manifiesto;
