import type { Manifiesto } from "../types.ts";

export default {
  api: 1, id: "proceso", version: "1.0.1", zona: "publicar",
  nombre: { es: "Registro del proceso", en: "Process record" },
  descripcion: {
    es: "Anota cuánto tecleas, pegas y borras cada día y genera un informe con la huella del texto para enseñar cómo escribiste tu obra. No prueba autoría ni detecta IA.",
    en: "Notes how much you type, paste and delete each day, and makes a report with the fingerprint of the text to show how you wrote your work. It does not prove authorship and does not detect AI.",
  },
  permisos: ["leer", "datos", "archivos"],
} satisfies Manifiesto;
