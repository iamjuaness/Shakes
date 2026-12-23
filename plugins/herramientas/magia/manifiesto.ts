import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "magia", version: "1.0.1", zona: "planificar",
  nombre: { es: "Sistemas de magia", en: "Magic systems" },
  descripcion: {
    es: "Diseña sistemas de magia sencillos o complejos: fuente, coste, límites, reglas, escuelas, hechizos, rangos, usuarios y avisos de coherencia.",
    en: "Design simple or complex systems of magic: source, cost, limits, rules, schools, spells, ranks, users and warnings of coherence.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "datos"],
} satisfies Manifiesto;
