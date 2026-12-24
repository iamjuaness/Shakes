import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "dialogo-auto", version: "1.1.0", zona: "escribir",
  nombre: { es: "Diálogo y comillas", en: "Dialogue and quotes" },
  descripcion: {
    es: "Convierte \" en comillas « » y -- en raya (—) mientras escribes.",
    en: "Changes \" to « » quotes and -- to a dialogue dash (—) while you write. For books in Spanish.",
  },
  permisos: [],
} satisfies Manifiesto;
