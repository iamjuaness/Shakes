import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error type error without @types/node package
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;
const version = JSON.parse(readFileSync("package.json", "utf8")).version;

// Lista de archivos de la compilación para que public/sw.js los guarde y la versión web funcione sin conexión.
const precache = {
  name: "precache",
  apply: "build" as const,
  generateBundle(this: any, _: unknown, bundle: Record<string, unknown>) {
    this.emitFile({ type: "asset", fileName: "precache.json", source: JSON.stringify(Object.keys(bundle).filter((f) => !f.endsWith(".map"))) });
  },
};

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react(), precache],
  define: { __APP_VERSION__: JSON.stringify(version) }, // la usan los archivos .shks y el registro de fallos

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
