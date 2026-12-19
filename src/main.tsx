import React from "react";
import ReactDOM from "react-dom/client";
import Root from "./Root";
import "./App.css";
// Letras legibles para el ajuste «Letra del texto» (el navegador solo las descarga si se usan).
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/400-italic.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/opendyslexic/400.css";
import "@fontsource/opendyslexic/400-italic.css";
import "@fontsource/opendyslexic/700.css";
import { idbGet, idbSet } from "./store";
import { esProyecto, normalize } from "./tree";
import { loadSettings } from "./settings";
import { enTauri, instalarArchivosNativos } from "./tauriFs";

// Carga el proyecto (IndexedDB; migra el localStorage del formato anterior) y el handle del archivo antes de pintar.
async function boot() {
  if (enTauri()) instalarArchivosNativos(); // escritorio: diálogos y archivos nativos
  await loadSettings(); // idioma y tema antes del primer pintado
  let project: ReturnType<typeof normalize> | null = null; // sin proyecto guardado: pantalla de inicio
  try {
    const saved = await idbGet<unknown>("project");
    const legacy = localStorage.getItem("shakes.book");
    // Lo guardado no es un proyecto (dañado): se aparta una copia antes de que el autoguardado lo sustituya por uno vacío.
    if (saved && !esProyecto(saved)) await idbSet(`rescate:${new Date().toISOString()}`, saved).catch(() => {});
    if (saved) project = normalize(saved);
    else if (legacy) project = normalize(JSON.parse(legacy));
  } catch {}
  let handle: any = null;
  try { handle = (await idbGet("handle")) ?? null; } catch {}
  let granted = false;
  try { granted = !!handle && (await handle.queryPermission({ mode: "readwrite" })) === "granted"; } catch {}
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <Root initial={project} handle={handle} granted={granted} />
    </React.StrictMode>,
  );
}
boot();

// Versión web: se instala como app y funciona sin conexión (public/sw.js). En el escritorio no hace falta.
if (import.meta.env.PROD && !enTauri() && "serviceWorker" in navigator) navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js").catch(() => {});
