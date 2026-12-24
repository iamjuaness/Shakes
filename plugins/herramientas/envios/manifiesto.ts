import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "envios", version: "1.0.1", zona: "publicar",
  nombre: { es: "Registro de envíos", en: "Submission log" },
  descripcion: {
    es: "Anota a qué agentes, editoriales, revistas o concursos mandas tu obra, en qué queda cada envío y cuáles pasaron el plazo sin respuesta. Exporta a hoja de cálculo.",
    en: "Note the agents, publishers, magazines or contests that got your work, the state of each submission and which ones are past their date. Exports to a spreadsheet.",
  },
  permisos: ["leer", "datos", "archivos"],
} satisfies Manifiesto;
