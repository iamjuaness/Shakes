import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "calendario", version: "1.1.1", zona: "planificar",
  nombre: { es: "Calendario", en: "Calendar" },
  descripcion: {
    es: "Vista mensual con las escenas según su fecha.",
    en: "Month view with the scenes by their date.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio", "diary"],
  permisos: ["leer"],
} satisfies Manifiesto;
