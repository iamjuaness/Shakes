import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "mapa-lugares", version: "1.1.0", zona: "planificar",
  nombre: { es: "Mapa de lugares", en: "Places map" },
  descripcion: {
    es: "Sube una imagen de mapa y coloca en ella tus fichas de lugar.",
    en: "Load the image of a map and put your place cards on it.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "datos", "archivos"],
} satisfies Manifiesto;
