import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "arcos-personaje", version: "2.0.1", zona: "planificar",
  nombre: { es: "Arcos de personaje", en: "Character arcs" },
  descripcion: {
    es: "Arco de cada personaje: tipo, momentos clave, curva de cambio, presencia por capítulo y avisos.",
    en: "The arc of each character: type, key moments, curve of change, presence by chapter and warnings.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "fichas", "datos"],
  clave: "arcos",
} satisfies Manifiesto;
