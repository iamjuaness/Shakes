import React from "react";
import ReactDOM from "react-dom/client";
import { flushSync } from "react-dom";
import Root from "./Root";
import "./styles/index.css";
import "@fontsource/eb-garamond/500.css"; // the titles of the interface
// Letras legibles para el ajuste «Letra del texto» (el navegador solo las descarga si se usan).
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/400-italic.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/opendyslexic/400.css";
import "@fontsource/opendyslexic/400-italic.css";
import "@fontsource/opendyslexic/700.css";
import { abrirLocal, idbCambiar, idbGet, locales, type Abierto } from "./store";
import { activar, activo, tomar } from "./locales";
import { Limite, Recuperacion } from "./Limite";
import { anotar } from "./diagnostico";
import { cargarDiccionario } from "./diccionario";
import { loadSettings } from "./settings";
import { enTauri, instalarArchivosNativos, mostrarVentana, vigilarCierre } from "./tauriFs";
import { vigilarVersion } from "./web/version";

window.addEventListener("error", (e) => anotar("ventana", e.error ?? e.message));
window.addEventListener("unhandledrejection", (e) => anotar("promesa", e.reason));

// Qué proyecto abre esta pestaña: el suyo si se recargó; si no, el último sin cerrar que no esté en otra. null: ninguno.
async function elegir(): Promise<{ id: string; lectura: boolean } | null> {
  const migrado = await locales.migrar();
  if (migrado) activar(migrado);
  await locales.repasar();
  const lista = await locales.lista(), mio = activo();
  // Al recargar, el navegador tarda un momento en soltar el cerrojo de la página anterior.
  if (mio && lista.some((l) => l.projectId === mio)) return { id: mio, lectura: !(await tomar(mio, 1000)) };
  for (const l of lista.filter((x) => x.abierto).sort((a, b) => b.modificado.localeCompare(a.modificado))) if (await tomar(l.projectId)) return { id: l.projectId, lectura: false };
  return null;
}

// The words of the dictionary from before 3.0.
function diccionarioViejo(): Record<string, string[]> {
  const pre = "shakes-diccionario-", out: Record<string, string[]> = {};
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(pre)) out[k.slice(pre.length)] = JSON.parse(localStorage.getItem(k) ?? "[]"); } catch (e) { anotar("diccionario.viejo", e); }
  return out;
}

// Carga el proyecto y su archivo antes de pintar. Si no se puede leer, pantalla de recuperación: nunca la de inicio como si no hubiera nada.
async function boot() {
  if (enTauri()) { // escritorio: diálogos y archivos nativos, y guardar antes de cerrar la ventana
    instalarArchivosNativos();
    vigilarCierre().catch((e) => anotar("ventana.cerrar", e));
  }
  await Promise.all([ // idioma y tema antes del primer pintado
    loadSettings(),
    cargarDiccionario({ leer: () => idbGet("diccionario"), cambiar: (f) => idbCambiar("diccionario", f), viejas: diccionarioViejo }).catch((e) => anotar("diccionario.leer", e)),
  ]);
  const raiz = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
  // `flushSync`: the screen and its theme are in the page when `boot` ends, and only then the window of the desktop appears.
  const pintar = (inicial: Abierto | null) => flushSync(() => raiz.render(
    <React.StrictMode>
      <Limite origen="app" app><Root inicial={inicial} /></Limite>
    </React.StrictMode>,
  ));
  let cual: { id: string; lectura: boolean } | null = null;
  try {
    cual = await elegir();
    if (cual) activar(cual.id);
    pintar(cual && (await abrirLocal(cual.id, cual.lectura)));
  } catch (e) {
    anotar("arranque.proyecto", e);
    flushSync(() => raiz.render(<Recuperacion id={cual?.id ?? null} alInicio={() => pintar(null)} />));
  }
}
boot().finally(() => enTauri() && mostrarVentana().catch((e) => anotar("ventana.mostrar", e)));

// Versión web: se instala como app y funciona sin conexión (src/web/sw.js). En el escritorio no hace falta.
vigilarVersion();
