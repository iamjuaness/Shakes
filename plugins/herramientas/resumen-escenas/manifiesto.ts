import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "resumen-escenas", version: "1.2.1", zona: "planificar",
  nombre: { es: "Resumen de escenas", en: "Scene summaries" },
  descripcion: {
    es: "Rellena las sinopsis vacías del corcho con las primeras frases de cada escena.",
    en: "Fills the empty synopses of the corkboard with the first sentences of each scene.",
  },
  permisos: ["leer", "texto"],
} satisfies Manifiesto;
