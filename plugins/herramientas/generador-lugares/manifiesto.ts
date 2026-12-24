import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "generador-lugares", version: "1.0.0", zona: "planificar",
  nombre: { es: "Generador de lugares infinitos", en: "Endless places" },
  descripcion: {
    es: "Crea lugares sin fin: elige mundo, cultura, tono y clima, o déjalo al azar. Cada lugar contiene otros (reino, ciudad, barrio, taberna, sótano…) y cada uno se explora de nuevo. Con gente, ganchos de trama, rumores y secretos. Guarda lo que quieras como fichas enlazadas.",
    en: "Creates places without end: choose world, culture, tone and climate, or leave it to chance. Each place contains others, with people, plot hooks, rumours and secrets. Save what you want as linked cards.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "fichas", "datos"],
  clave: "lugares",
} satisfies Manifiesto;
