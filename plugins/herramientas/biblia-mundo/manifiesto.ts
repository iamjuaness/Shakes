import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "biblia-mundo", version: "1.0.1", zona: "planificar",
  nombre: { es: "Biblia del mundo", en: "World bible" },
  descripcion: {
    es: "El wiki de tu mundo: geografía, historia, religión, poder, economía, costumbres, tecnología, especies y conflictos, con preguntas guía y entradas propias. Se guarda como Markdown.",
    en: "The wiki of your world: geography, history, religion, power, economy, customs, technology, species and conflicts, with guide questions and your own entries. Saves as Markdown.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "datos", "archivos"],
  clave: "biblia",
} satisfies Manifiesto;
