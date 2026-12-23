import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "guion", version: "1.2.1", zona: "escribir",
  nombre: { es: "Guion", en: "Script" },
  descripcion: {
    es: "Escribe guiones de cine o serie por escenas: encabezado, acción, personaje, acotación, diálogo y transición con Tab e Intro; desglose de escenas y reparto, minutos aproximados y exportación a Fountain y PDF con formato de industria.",
    en: "Write film, series, theatre, comic or audio scripts: heading, action, character, dialogue and transition with Tab and Enter; scene breakdown, cast, minutes, and export to Fountain and PDF.",
  },
  formatos: ["film", "theatre", "comic", "audio"],
  permisos: ["leer", "texto", "archivos"],
} satisfies Manifiesto;
