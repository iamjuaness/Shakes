import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "repeticiones", version: "1.3.1", zona: "editar",
  nombre: { es: "Repeticiones y muletillas", en: "Repetitions and crutch words" },
  descripcion: {
    es: "Subraya palabras repetidas cerca y muletillas. Clic en una: sinónimos de un tesauro de unas 21.000 palabras, en la misma forma (tiempo, género y número) y ordenados según la frase.",
    en: "Underlines words that repeat near and filler words. Click one: synonyms in the same form, ordered by the sentence. For books in Spanish.",
  },
  permisos: [],
} satisfies Manifiesto;
