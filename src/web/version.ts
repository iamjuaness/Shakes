// The web version and its updates (NUC-06): it registers the service worker, and says when a new version is ready. The page does not load again by
// itself: the user presses the button of the bar. The desktop has its own updater (update.ts).
import { useSyncExternalStore } from "react";
import { anotar } from "../diagnostico";
import { enTauri } from "../tauriFs";

let aplicar: (() => void) | null = null; // null: there is no new version
const subs = new Set<() => void>();
const hay = (f: () => void) => { aplicar = f; subs.forEach((x) => x()); };
export const useVersionNueva = () => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, () => aplicar);

export function vigilarVersion(): void {
  if (!import.meta.env.PROD || enTauri() || !("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker, recargar = () => location.reload();
  let pedida = false, controlada = !!sw.controller; // false: this is the first visit, and there is no version before this one
  sw.addEventListener("controllerchange", () => {
    if (pedida) return recargar();
    if (controlada) hay(recargar); // another tab accepted the new version
    controlada = true;
  });
  const lista = (r: ServiceWorkerRegistration) => { if (r.waiting && sw.controller) hay(() => { pedida = true; r.waiting ? r.waiting.postMessage("activar") : recargar(); }); };
  sw.register(import.meta.env.BASE_URL + "sw.js").then((r) => {
    lista(r);
    r.addEventListener("updatefound", () => { const nuevo = r.installing; nuevo?.addEventListener("statechange", () => { if (nuevo.state === "installed") lista(r); }); });
  }).catch((e) => anotar("sin-conexion", e));
}
