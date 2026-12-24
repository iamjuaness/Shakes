import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "emociones", version: "1.0.0", zona: "escribir",
  nombre: { es: "Emociones y sentidos", en: "Emotions and senses" },
  descripcion: {
    es: "Mostrar, no contar: señales del cuerpo, gestos y sensaciones de 16 emociones, cómo se ven cuando crecen y palabras para los cinco sentidos. Clic para copiar.",
    en: "Show, don't tell: signs of the body, gestures and sensations of 16 emotions, how they grow, and words for the five senses. Click to copy.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio", "poetry", "diary"],
  permisos: [],
} satisfies Manifiesto;
