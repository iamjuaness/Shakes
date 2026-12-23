import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "cronologia-mundo", version: "1.0.1", zona: "planificar",
  nombre: { es: "Cronología del mundo", en: "World timeline" },
  descripcion: {
    es: "La historia de tu mundo por años y eras (también antes de la novela): fundaciones, guerras, nacimientos. Vincula fichas, usa tu propio calendario y guárdala como Markdown.",
    en: "The history of your world by years and eras, also before the novel: foundations, wars, births. Links cards, uses your own calendar and saves as Markdown.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "datos", "archivos"],
  clave: "cronologia",
} satisfies Manifiesto;
