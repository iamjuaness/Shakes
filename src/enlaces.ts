// The links of the text (EDI-06), and how the app opens an address outside.
import { anotar } from "./diagnostico.ts";

const SEGURO = /^(?:https?:\/\/[^\s/]|mailto:[^\s@]+@)\S*$/i;
export const esEnlace = (s: string) => SEGURO.test(s);
// What the user wrote, as an address: «shakes.app» is https and «ana@mar.es» is mailto. null: it is not an address.
export function enlaceDe(s: string): string | null {
  const x = s.trim(), con = /^[a-z][\w+.-]*:/i.test(x) && !/^[\w.-]+:\d/.test(x) ? x : /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(x) ? "mailto:" + x : /^[^\s/]+\.[^\s/.]{2,}(?:[/?#:]\S*)?$/.test(x) ? "https://" + x : x;
  return esEnlace(con) ? con : null;
}

export async function abrirFuera(url: string) {
  try {
    if ("__TAURI_INTERNALS__" in window) return await (await import("@tauri-apps/plugin-opener")).openUrl(url);
  } catch (e) { anotar("abrir.fuera", e); /* the browser opens it */ }
  window.open(url, "_blank", "noopener");
}
