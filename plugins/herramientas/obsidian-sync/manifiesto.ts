import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "obsidian-sync", version: "1.3.0", zona: "planificar",
  nombre: { es: "Sincronizar con Obsidian", en: "Sync with Obsidian" },
  descripcion: {
    es: "Vuelca las fichas como notas .md con enlaces a una carpeta (bóveda de Obsidian).",
    en: "Writes the cards as .md notes with links to a folder (an Obsidian vault).",
  },
  permisos: ["leer", "archivos"],
} satisfies Manifiesto;
