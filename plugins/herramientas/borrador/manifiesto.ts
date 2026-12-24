import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "borrador", version: "1.2.1", zona: "escribir",
  nombre: { es: "Borrador de historia", en: "Story draft" },
  descripcion: {
    es: "Esboza tu historia: premisa, lluvia de ideas, estructura por beats y tablero de escenas que se convierten en escenas reales.",
    en: "Sketch your story: premise, ideas, structure by beats and a board of scenes that become real scenes.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "texto", "datos"],
} satisfies Manifiesto;
