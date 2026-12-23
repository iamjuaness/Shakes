import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "serial", version: "1.0.1", zona: "publicar",
  nombre: { es: "Publicar por entregas", en: "Serial publishing" },
  descripcion: {
    es: "Para novelas por entregas: copia cada capítulo listo para Wattpad, AO3, Royal Road, foros o Markdown, marca lo publicado y calcula cuántas semanas de reserva te quedan.",
    en: "For serial novels: copies each chapter ready for Wattpad, AO3, Royal Road, forums or Markdown, marks what is published and counts the weeks that you have in reserve.",
  },
  formatos: ["novel", "short", "poetry", "diary", "letters"],
  permisos: ["leer", "datos"],
} satisfies Manifiesto;
