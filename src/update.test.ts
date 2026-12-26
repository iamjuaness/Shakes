import assert from "node:assert/strict";
import { compareVersions, parseRelease } from "./update.ts";
import { EN, KEYS, ponerTeclas, setLang, t } from "./i18n.ts";

assert.ok(compareVersions("0.10.0", "0.9.9") > 0 && compareVersions("v1.0.0", "1.0.0") === 0 && compareVersions("0.5.0", "0.5.1") < 0);
const rel = { tag_name: "v0.6.0", html_url: "https://github.com/iamjuaness/Shakes/releases/tag/v0.6.0", body: "- algo", assets: [{ name: "Shakes_0.6.0_x64-setup.exe", browser_download_url: "https://github.com/x/y.exe" }] };
assert.equal(parseRelease(rel, "0.5.0", false)?.asset, "https://github.com/x/y.exe");
const conMac = { ...rel, assets: [...rel.assets, { name: "Shakes_0.6.0_universal.dmg", browser_download_url: "https://github.com/x/y.dmg" }] };
assert.equal(parseRelease(conMac, "0.5.0", true)?.asset, "https://github.com/x/y.dmg", "Mac: el .dmg");
assert.equal(parseRelease(conMac, "0.5.0", false)?.asset, "https://github.com/x/y.exe", "Windows: el .exe");
assert.equal(parseRelease(rel, "0.5.0", true)?.asset, undefined, "Mac sin .dmg: abre la página de la release");
assert.equal(parseRelease(rel, "0.6.0"), null, "misma versión: sin aviso");
assert.equal(parseRelease({ ...rel, draft: true }, "0.5.0"), null, "borrador");
assert.equal(parseRelease({ ...rel, html_url: "http://evil" }, "0.5.0")?.page, "https://github.com/iamjuaness/Shakes/releases", "url no https de GitHub: se ignora");
assert.equal(parseRelease({ ...rel, assets: [{ name: "a.exe", browser_download_url: "http://x" }] }, "0.5.0", false)?.asset, undefined, "solo https");

// i18n: mismas claves y mismos marcadores {x} en ambos idiomas
const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
ponerTeclas((id) => `{k_${id}}`);
for (const k of KEYS) { setLang("es"); const a = t(k); assert.ok(EN[k] !== undefined, "falta en inglés: " + k); assert.equal(ph(a), ph(EN[k]), "marcadores distintos: " + k); }
setLang("en"); assert.equal(t("st.today", { n: "+3" }), "Today +3");
assert.equal(t("no.existe" as never), undefined, "a key that does not exist does not stop the page");
ponerTeclas((id) => (id === "paleta" ? "Ctrl+K" : ""));
assert.equal(t("pal.title"), "Find any action, chapter or card (Ctrl+K)");
assert.equal(t("settings.open"), "Settings", "an action without keys");
console.log("update/i18n ok");
