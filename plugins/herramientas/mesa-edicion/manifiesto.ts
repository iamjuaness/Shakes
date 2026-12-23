import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "mesa-edicion", version: "1.2.2", zona: "editar",
  nombre: { es: "Mesa de edición", en: "Editing desk" },
  descripcion: {
    es: "Edita tu libro como un editor: informe por capítulo, correcciones de todo el texto (ortotipografía, gramática, estilo, narrativa) y revisión paso a paso.",
    en: "Edit your book as an editor does: a report by chapter, corrections of all the text and a revision step by step.",
  },
  permisos: ["leer", "texto", "datos"],
  clave: "edicion",
} satisfies Manifiesto;
