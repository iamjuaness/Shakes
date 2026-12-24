import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "generador-personajes", version: "1.0.1", zona: "planificar",
  nombre: { es: "Generador de personajes infinitos", en: "Endless characters" },
  descripcion: {
    es: "Crea personajes sin fin, totalmente al azar o fijando lo que necesites: papel, género, edad, oficio, época y cultura. Bloquea lo que te gusta y vuelve a sortear el resto. También crea familias, parejas y bandas con relaciones en los dos sentidos.",
    en: "Creates characters without end, by chance or with what you fix: role, gender, age, job, era and culture. Lock what you like and draw the rest again. Also families, couples and gangs with their relations.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "fichas", "datos"],
  clave: "personajes",
} satisfies Manifiesto;
