import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error type error without @types/node package
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;
const version = JSON.parse(readFileSync("package.json", "utf8")).version;

// Writes sw.js with the files of this build (NUC-06). The browser finds a new version when one byte of that file changes: the name of the cache has
// the version of the app and a summary of the files. OPCIONALES: what not all users need, which the browser keeps the first time that it reads it.
const DE_UN_IDIOMA = /node_modules\/dictionary-(?!es\/|en\/)/;
const sinConexion = {
  name: "sin-conexion",
  apply: "build" as const,
  generateBundle(this: any, _: unknown, bundle: Record<string, { originalFileNames?: string[] }>) {
    const fijos = readdirSync("public"), deUno = (f: string) => !!bundle[f]?.originalFileNames?.some((x) => DE_UN_IDIOMA.test(x.replace(/\\/g, "/")));
    const app = Object.keys(bundle).filter((f) => !f.endsWith(".map")), siempre = fijos.filter((f) => /\.(png|webmanifest)$/.test(f));
    const lista = ["./", ...app.filter((f) => !deUno(f) && f !== "index.html"), ...siempre], opcionales = [...app.filter(deUno), ...fijos.filter((f) => !siempre.includes(f))];
    const huella = createHash("sha256").update(JSON.stringify([lista, opcionales])).update(fijos.map((f) => createHash("sha256").update(readFileSync("public/" + f)).digest("hex")).join()).digest("hex").slice(0, 8);
    const valor: Record<string, unknown> = { CACHE: `shakes-${version}-${huella}`, LISTA: lista, OPCIONALES: opcionales };
    this.emitFile({ type: "asset", fileName: "sw.js", source: readFileSync("src/web/sw.js", "utf8").replace(/__([A-Z]+)__/g, (_m, k) => JSON.stringify(valor[k])) });
  },
};

// The web version has the same security policy as the desktop (PRI-01), in the page, because its host cannot send headers. Tauri adds its own.
const politica = {
  name: "politica",
  apply: "build" as const,
  transformIndexHtml: () => (process.env.TAURI_ENV_PLATFORM ? [] : [{
    tag: "meta", injectTo: "head-prepend" as const,
    attrs: { "http-equiv": "Content-Security-Policy", content: JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8")).app.security.csp.replace(/ (?:ipc:|http:\/\/ipc\.localhost|ws:\/\/localhost:\d+)/g, "") },
  }]),
};

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react(), politica, sinConexion],
  worker: { format: "es" as const }, // the Worker of the analysis loads each language alone
  build: { assetsInlineLimit: 0 }, // a small file in the code is a `data:` address, and the security policy does not let the app read it (F65)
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
