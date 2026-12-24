import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "fichas-auto", version: "1.2.2", zona: "escribir",
  nombre: { es: "Fichas automáticas", en: "Automatic cards" },
  descripcion: {
    es: "Detecta nombres y lugares nuevos y propone crear su ficha; sugiere fichas parecidas al escribir; resalta las fichas en el texto y muestra la ficha al pulsarlas.",
    en: "Finds new names and places and offers a card for them; suggests cards while you write; marks the cards in the text and shows a card when you click it.",
  },
  permisos: ["leer", "fichas"],
} satisfies Manifiesto;
