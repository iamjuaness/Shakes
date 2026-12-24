import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "notas-laterales", version: "1.1.1", zona: "escribir",
  nombre: { es: "Notas laterales", en: "Side notes" },
  descripcion: {
    es: "Abre un .md o .txt con tus notas previas en un panel a la derecha mientras escribes.",
    en: "Opens a .md or .txt file with your notes in a panel at the right while you write.",
  },
  permisos: ["archivos"],
} satisfies Manifiesto;
