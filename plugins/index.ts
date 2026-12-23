// Plugins de la app. Dos clases: las herramientas (código, una carpeta cada una) y los paquetes (JSON de temas y estructuras, sin código).
// The app has all the manifests from the start. The code of a tool is a file of its own, and it loads when the tool is on (PLU-01).
import { parsePlugin, type Plugin } from "../src/plugins";
import type { Manifiesto, ToolPlugin } from "./herramientas/types";

export const catalog: Plugin[] = Object.values(import.meta.glob("./{temas,estructuras}/**/*.json", { eager: true, import: "default" }))
  .map(parsePlugin).filter((p): p is Plugin => typeof p !== "string");

export const fichas: Manifiesto[] = Object.values(import.meta.glob<Manifiesto>("./herramientas/*/manifiesto.ts", { eager: true, import: "default" }));
const codigo = import.meta.glob<ToolPlugin>("./herramientas/*/index.{ts,tsx}", { import: "default" });
export const cargarCodigo = (id: string): Promise<ToolPlugin> => (codigo[`./herramientas/${id}/index.tsx`] ?? codigo[`./herramientas/${id}/index.ts`])();

// Se encienden solos la primera vez que se abre Shakes; el resto lo elige el usuario en la pestaña Herramientas.
export const ESSENTIAL = ["fichas-auto", "dialogo-auto", "repeticiones", "notas-margen", "estructura-vogler", "taller-creativo", "mesa-edicion"];
// Esenciales añadidos después: se encienden una vez también en las instalaciones existentes (luego el usuario manda).
export const ESSENTIAL_NEW = ["taller-creativo", "mesa-edicion"];
