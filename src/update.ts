// Actualizaciones: consulta la última release de GitHub y la compara con la versión instalada. Sin dependencias de React.
// Test: node src/update.test.ts
import { anotar } from "./diagnostico.ts";
import { abrirFuera } from "./enlaces.ts";
import { t } from "./i18n.ts";

const REPO = "iamjuaness/Shakes";
export interface Update { version: string; notes: string; page: string; asset?: string }

const num = (v: string) => v.replace(/^v/i, "").split("-")[0].split(".").map((x) => parseInt(x, 10) || 0);
// > 0 si `a` es más nueva que `b` (semver simple: 1.10.0 > 1.9.9; ignora sufijos -beta).
export function compareVersions(a: string, b: string): number {
  const x = num(a), y = num(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

// Sistema donde corre la app: elige el instalador de la release (.exe en Windows, .dmg en Mac).
export const enMac = () => typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent);

// Convierte la respuesta de /releases/latest; null si no es más nueva que `current` o es borrador/prerelease.
export function parseRelease(r: any, current: string, mac = enMac()): Update | null {
  if (!r || typeof r.tag_name !== "string" || r.draft || r.prerelease) return null;
  if (compareVersions(r.tag_name, current) <= 0) return null;
  const ext = mac ? /\.dmg$/i : /\.exe$/i;
  const exe = (Array.isArray(r.assets) ? r.assets : []).find((a: any) => ext.test(a?.name) && /^https:\/\//.test(a?.browser_download_url));
  const page = typeof r.html_url === "string" && /^https:\/\/github\.com\//.test(r.html_url) ? r.html_url : `https://github.com/${REPO}/releases`;
  return { version: r.tag_name.replace(/^v/i, ""), notes: typeof r.body === "string" ? r.body : "", page, asset: exe?.browser_download_url };
}

export async function checkUpdate(current: string): Promise<Update | null> {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
  if (r.status === 404) return null; // aún no hay releases
  if (!r.ok) throw new Error(r.status === 403 ? t("upd.limite") : `GitHub ${r.status}`);
  return parseRelease(await r.json(), current);
}

// En escritorio con actualizador firmado: descarga, comprueba la firma e instala (la app se cierra), previa
// confirmación. `aSalvo` runs after the download, because the user can write during it: with false, nothing is installed. Sin él (o si falla), abre el instalador o la página de la release en el navegador.
export async function openUpdate(u: Update, confirmar?: () => Promise<boolean>, aSalvo: () => Promise<boolean> = async () => true) {
  if (confirmar && "__TAURI_INTERNALS__" in globalThis) {
    try {
      const firmada = await (await import("@tauri-apps/plugin-updater")).check();
      if (firmada) {
        if (!(await confirmar())) return;
        await firmada.download();
        if (await aSalvo()) await firmada.install();
        return;
      }
    } catch (e) { anotar("actualizar.instalar", e); /* actualizador sin activar o sin latest.json: descarga a mano */ }
  }
  await abrirFuera(u.asset ?? u.page);
}
