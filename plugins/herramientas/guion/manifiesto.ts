import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "guion", version: "1.3.0", zona: "escribir",
  nombre: { es: "Guion", en: "Script" },
  descripcion: {
    es: "Escribe guiones de cine o serie por escenas: encabezado, acción, personaje, acotación, diálogo y transición con Tab e Intro; desglose por lugares en cine, reparto con parlamentos por acto en teatro, palabras por viñeta en cómic, y voces, sonidos y duración en radio. Exporta a Fountain y a PDF con formato de industria.",
    en: "Write film, series, theatre, comic or audio scripts: heading, action, character, dialogue and transition with Tab and Enter; breakdown by place for film, cast with speeches by act for theatre, words by panel for comics, and voices, sounds and time for audio. It exports to Fountain and PDF.",
  },
  formatos: ["film", "theatre", "comic", "audio"],
  permisos: ["leer", "texto", "archivos"],
} satisfies Manifiesto;
