import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "maquina-escribir", version: "1.0.1", zona: "escribir",
  nombre: { es: "Máquina de escribir", en: "Typewriter" },
  descripcion: {
    es: "Mantiene la línea que escribes en el centro de la pantalla.",
    en: "Keeps the line that you write in the centre of the screen.",
  },
  permisos: [],
} satisfies Manifiesto;
