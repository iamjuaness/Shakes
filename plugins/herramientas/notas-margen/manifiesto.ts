import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "notas-margen", version: "1.2.0", zona: "editar",
  nombre: { es: "Notas al margen", en: "Margin notes" },
  descripcion: {
    es: "Añade notas a tramos de texto; se listan a la derecha y no salen en las exportaciones.",
    en: "Adds notes to parts of the text. They are in a list at the right and do not go to the exports.",
  },
  permisos: [],
} satisfies Manifiesto;
