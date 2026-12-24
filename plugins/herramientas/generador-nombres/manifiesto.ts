import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "generador-nombres", version: "1.1.0", zona: "planificar",
  nombre: { es: "Generador de nombres", en: "Name generator" },
  descripcion: {
    es: "Nombres por cultura o época; al elegir uno crea su ficha.",
    en: "Names by culture or era. When you choose one, its card is created.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["fichas"],
} satisfies Manifiesto;
