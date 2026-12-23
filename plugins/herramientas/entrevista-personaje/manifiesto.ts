import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "entrevista-personaje", version: "1.0.0", zona: "planificar",
  nombre: { es: "Entrevista de personaje", en: "Character interview" },
  descripcion: {
    es: "27 preguntas a fondo para cada personaje: pasado, deseos y miedos, día a día, voz, relaciones y secretos. Las respuestas se pasan a las notas de su ficha con un clic.",
    en: "27 questions for each character: past, wishes and fears, daily life, voice, relations and secrets. The answers go to the notes of the card with one click.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "fichas", "datos"],
  clave: "entrevista",
} satisfies Manifiesto;
