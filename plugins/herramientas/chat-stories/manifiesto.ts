import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "chat-stories", version: "1.0.0", zona: "escribir",
  nombre: { es: "Chat Stories", en: "Chat stories" },
  descripcion: {
    es: "Escribe historias en formato chat: tecleas «Ana: hola» y ves al instante un teléfono con las burbujas. Tres estilos, notas de tiempo, fotos y varios chats por libro. Exporta una página HTML que reproduce la conversación con «escribiendo…», o copia el texto.",
    en: "Write stories as a chat: type “Ana: hello” and see a phone with the bubbles at once. Three styles, time notes, photos and more than one chat for each book. Exports an HTML page that plays the conversation, or copies the text.",
  },
  formatos: ["novel", "short", "letters", "film", "theatre", "comic", "audio"],
  permisos: ["leer", "datos", "archivos"],
  clave: "chatStories",
} satisfies Manifiesto;
