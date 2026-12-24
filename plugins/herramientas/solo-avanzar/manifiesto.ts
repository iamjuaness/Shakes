import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "solo-avanzar", version: "1.0.1", zona: "escribir",
  nombre: { es: "Solo avanzar", en: "Forward only" },
  descripcion: {
    es: "Un botón junto al texto que impide borrar mientras escribes: el primer borrador sale entero y lo corriges después.",
    en: "A button next to the text that does not let you delete while you write: the first draft comes out whole and you correct it later.",
  },
  permisos: [],
} satisfies Manifiesto;
