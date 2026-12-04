import { L } from "../_comun/idioma.ts";
import type { ToolPlugin } from "../types";
import { decorar } from "../_comun/decorar";
import { sinonimos, usarTesauro } from "../_comun/sinonimos";
import { muletillas, repeticiones } from "./reglas";
import { enEspanol } from "../_comun/texto";

// Tesauro grande (unas 21.000 palabras, LGPL) que la app sirve junto a su index.html (ruta relativa: vale también
// para la versión web en /Shakes/app/). Se carga una vez, al activar el
// plugin en una obra en español; sin él (versiones antiguas de Shakes) quedan los sinónimos de la lista propia.
let tesauro: Promise<void> | undefined;
const cargar = () => (tesauro ??= fetch("tesauro-es.txt").then((r) => (r.ok ? r.text() : Promise.reject(r.status))).then(usarTesauro).catch(() => {}));

// Clic en una palabra subrayada: menú con sustitutos (o «Quitar» en las muletillas).
export const repeticionesTool: ToolPlugin = {
  id: "repeticiones",
  name: "Repeticiones y muletillas",
  extensions: (host) => !enEspanol(host()) ? [] : [decorar("repeticiones", (t, previo) => [
    ...repeticiones(t, previo).map((r) => ({ from: r.from, to: r.to, class: "repe", learn: r.palabra, lazy: async () => { await cargar(); return sinonimos(t.slice(r.from, r.to), r.ctx); }, title: L(`«${r.palabra}» ya salió hace ${r.distancia} palabras.`, `“${r.palabra}” already appeared ${r.distancia} words ago.`) + (r.sugerencias.length ? "" : L(" Sin sinónimo en el diccionario: añade el tuyo desde el menú, reformula o usa un pronombre.", " No synonym in the dictionary: add yours from the menu, rephrase or use a pronoun.")) })),
    ...muletillas(t).map((m) => ({ from: m.from, to: m.to, class: "muleti", sug: m.sugerencias, title: L(`Muletilla: «${m.frase}». Sustituye o quita.`, `Filler: “${m.frase}”. Replace or remove.`) })),
  ], cargar())],
};
