import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "kit-publicacion", version: "1.0.0", zona: "publicar",
  nombre: { es: "Kit de publicación", en: "Publishing kit" },
  descripcion: {
    es: "Logline, sinopsis, contraportada, palabras clave, carta a editoriales y lista de tareas antes de publicar.",
    en: "Logline, synopsis, back cover, keywords, letter to publishers and a list of tasks before you publish.",
  },
  permisos: ["leer", "datos", "archivos"],
  clave: "publicacion",
} satisfies Manifiesto;
