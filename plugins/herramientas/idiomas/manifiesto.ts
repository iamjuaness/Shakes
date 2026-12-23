import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "idiomas", version: "2.1.1", zona: "planificar",
  nombre: { es: "Creador de idiomas", en: "Language creator" },
  descripcion: {
    es: "Asistente paso a paso (sonido, largo, orden, letras, palabras esenciales). Crea un idioma completo a partir del idioma del libro: sonidos, diccionario entero, gramática, traductor que conjuga y reordena, letras propias, dialectos y cultura.",
    en: "Step by step: sound, length, order, letters and basic words. Creates a full language from the language of the book: sounds, dictionary, grammar, translator, letters, dialects and culture.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "datos", "red", "archivos"],
} satisfies Manifiesto;
