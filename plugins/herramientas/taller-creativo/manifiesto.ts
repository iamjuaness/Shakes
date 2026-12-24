import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "taller-creativo", version: "1.0.1", zona: "planificar",
  nombre: { es: "Taller creativo", en: "Creative workshop" },
  descripcion: {
    es: "Crea personajes completos de acuerdo a tu historia (nombre de 60 culturas y 8 épocas, oficio, virtudes, defecto, herida, mentira, arco, deseo, miedo, secreto y relación con tu protagonista), lugares, objetos, conflictos, giros, «¿y si…?», títulos, ejercicios para el bloqueo y sprints.",
    en: "Creates full characters that agree with your story, places, objects, conflicts, turns, “what if…?”, titles, exercises for the block and sprints.",
  },
  permisos: ["leer", "texto", "fichas", "datos"],
  clave: "taller",
} satisfies Manifiesto;
