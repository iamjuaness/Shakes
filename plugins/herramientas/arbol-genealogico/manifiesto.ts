import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "arbol-genealogico", version: "1.2.0", zona: "planificar",
  nombre: { es: "Árbol genealógico", en: "Family tree" },
  descripcion: {
    es: "Dibuja generaciones a partir de relaciones como «padre de», «hijo de», «esposa de».",
    en: "Draws the generations from relations such as “father of”, “son of” or “wife of”.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer"],
} satisfies Manifiesto;
