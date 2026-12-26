// Corrector ortográfico del núcleo, en el idioma de la obra (Project.lang), no en el de la interfaz.
// Diccionarios Hunspell de los paquetes dictionary-<código> (wooorm/dictionaries): español, inglés, portugués,
// francés y alemán van dentro de la app; los demás se bajan de jsDelivr la primera vez, se comprueban (huellas.ts) y se guardan en
// IndexedDB (después funciona sin conexión).
// El diccionario se compila y consulta en un Web Worker (spellWorker.ts): la interfaz no se congela.
import { decorar } from "./comun/decorar";
import { alCambiar, aprender, propias } from "./diccionario";
import { fallos, palabrasDe } from "./comun/revisar";
import { getSettings } from "./settings";
import { NoCoincide, comprobado, versionDe } from "./huellas";
import { idbDel, idbGet, idbSet } from "./store";
import { anotar } from "./diagnostico";
import { namesOf, type Card } from "./tree";
import { t } from "./i18n";
import { SPELL_LANGS, langName } from "./lenguas";
import esAff from "../node_modules/dictionary-es/index.aff?url";
import esDic from "../node_modules/dictionary-es/index.dic?url";
import enAff from "../node_modules/dictionary-en/index.aff?url";
import enDic from "../node_modules/dictionary-en/index.dic?url";
import ptAff from "../node_modules/dictionary-pt/index.aff?url";
import ptDic from "../node_modules/dictionary-pt/index.dic?url";
import frAff from "../node_modules/dictionary-fr/index.aff?url";
import frDic from "../node_modules/dictionary-fr/index.dic?url";
import deAff from "../node_modules/dictionary-de/index.aff?url";
import deDic from "../node_modules/dictionary-de/index.dic?url";

export { SPELL_LANGS, langName };

const LOCAL: Record<string, string[]> = { es: [esAff, esDic], en: [enAff, enDic], pt: [ptAff, ptDic], fr: [frAff, frDic], de: [deAff, deDic] };
const leer = (u: string) => fetch(u).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r; });
export async function diccionario(code: string): Promise<string[]> { // [aff, dic]; el plugin de idiomas lo usa como base
  idbDel("dic:" + code).catch((e) => anotar("diccionario.quitar", e)); // what a version before 3.0 kept without a check
  if (LOCAL[code]) return Promise.all(LOCAL[code].map((u) => leer(u).then((r) => r.text())));
  const key = `dic:${code}@${versionDe(code)}`;
  const hit = await idbGet<string[]>(key).catch((e) => anotar("diccionario.leer", e));
  if (hit) return hit;
  if (!getSettings().diccionarios) throw new Error("apagado");
  const base = `https://cdn.jsdelivr.net/npm/dictionary-${code.toLowerCase()}@${versionDe(code)}/index.`;
  const r = await Promise.all((["aff", "dic"] as const).map(async (x, i) => comprobado(code, i as 0 | 1, new Uint8Array(await (await leer(base + x)).arrayBuffer()))));
  idbSet(key, r).catch((e) => anotar("diccionario.guardar", e)); // sin almacenamiento: se vuelve a bajar la próxima vez
  return r;
}

// Corrector de un idioma en su worker. `correct` es síncrono (lo exige el subrayado): responde con lo que ya sabe y
// pregunta al worker las palabras nuevas en lote; cuando hay respuestas con errores avisa a `oyentes` para redibujar.
const TOPE = 50_000; // words in the cache of one language
class Remoto {
  private w = new Worker(new URL("./spellWorker.ts", import.meta.url), { type: "module" });
  private cache = new Map<string, boolean>();
  private pend = new Set<string>();
  private sugs = new Map<number, (s: string[]) => void>();
  private n = 0;
  private timer = 0;
  oyentes = new Set<() => void>();
  listo: Promise<void>;
  constructor(aff: string, dic: string) {
    this.listo = new Promise((ok, mal) => {
      this.w.onmessage = (e) => {
        const m = e.data;
        if (m.t === "ready") ok();
        else if (m.t === "error") { if (m.id !== undefined) this.sugs.get(m.id)?.([]); else mal(new Error(m.e)); }
        else if (m.t === "check") {
          let malas = false;
          m.words.forEach((w: string, i: number) => { this.cache.set(w, m.ok[i]); if (!m.ok[i]) malas = true; });
          for (const w of this.cache.keys()) if (this.cache.size > TOPE) this.cache.delete(w); else break; // the oldest ones go
          if (malas) this.oyentes.forEach((f) => f());
        } else if (m.t === "suggest") { this.sugs.get(m.id)?.(m.sug); this.sugs.delete(m.id); }
      };
      this.w.onerror = (e) => mal(e);
    });
    this.w.postMessage({ t: "load", aff, dic });
  }
  correct(w: string): boolean {
    const c = this.cache.get(w);
    if (c !== undefined) return c;
    this.pend.add(w);
    this.timer ||= setTimeout(() => { this.timer = 0; this.w.postMessage({ t: "check", words: [...this.pend] }); this.pend.clear(); }) as unknown as number;
    return true; // mientras no se sabe, no se marca
  }
  suggest(word: string): Promise<string[]> {
    const id = ++this.n;
    return new Promise((r) => { this.sugs.set(id, r); this.w.postMessage({ t: "suggest", id, word }); });
  }
}

const cargados = new Map<string, Promise<Remoto>>();
// Un worker por idioma, compartido por todos los editores. Si falla, se reintenta al reabrir.
export function corrector(code: string): Promise<Remoto> {
  let p = cargados.get(code);
  if (!p) {
    p = diccionario(code).then(([a, d]) => { const r = new Remoto(a, d); return r.listo.then(() => r); });
    p.catch(() => cargados.delete(code));
    cargados.set(code, p);
  }
  return p;
}

// Extensión del editor: subraya en rojo lo que el diccionario de `idioma()` no conoce (nombres y apodos de fichas nunca).
// `alaObra`: puts a word in the style sheet of the work.
// `idioma()` null: corrector apagado. Al encenderlo o apagarlo, `recalcular(view, "ortografia")`: el editor sigue siendo el mismo.
export function ortografia(idioma: () => string | null, cards: () => Card[], onError: (msg: string) => void, alaObra: (w: string) => void) {
  let lang: string | null = null, sp: Remoto | null = null, extra = new Set<string>();
  let refrescar: (() => void) | null = null; // cuando el worker contesta con errores nuevos, se redibuja el editor
  let fichas: unknown = null, deFichas = new Set<string>(); // se recalcula solo si cambian las fichas
  function seguir() {
    const nuevo = idioma();
    if (nuevo === lang) return;
    if (refrescar) sp?.oyentes.delete(refrescar);
    lang = nuevo; sp = null;
    if (!nuevo) return;
    extra = new Set(propias(nuevo));
    corrector(nuevo).then((s) => { if (lang !== nuevo) return; sp = s; if (refrescar) { s.oyentes.add(refrescar); refrescar(); } },
      (e) => { if (lang === nuevo) onError(t(e instanceof NoCoincide ? "sp.otro" : getSettings().diccionarios ? "sp.fail" : "sp.apagado", { l: langName(nuevo) })); });
  }
  const suscribir = (f: () => void) => {
    refrescar = f; sp?.oyentes.add(f);
    const dejar = alCambiar(() => { if (!lang) return; extra = new Set(propias(lang)); f(); });
    return () => { dejar(); sp?.oyentes.delete(f); if (refrescar === f) refrescar = null; };
  };
  return decorar("ortografia", (text) => {
    seguir();
    if (!sp) return [];
    const dicLang = lang!, cs = cards();
    if (fichas !== cs) { fichas = cs; deFichas = palabrasDe(cs.flatMap((c) => namesOf(c))); }
    const dic = sp;
    const conocidas = deFichas.size ? new Set([...deFichas, ...extra]) : extra;
    return fallos(text, dic, conocidas).map((f) => ({
      from: f.from, to: f.to, class: "ortografia", title: t("sp.title"), attrs: { "aria-invalid": "spelling" }, // a screen reader says «spelling error»
      lazy: () => dic.suggest(f.word),
      acciones: [
        { label: t("sp.add", { w: f.word }), run: () => void aprender(dicLang, f.word).catch((e) => { anotar("diccionario.guardar", e); onError(t("dic.noGuarda")); }) },
        { label: t("sp.obra", { w: f.word }), run: () => alaObra(f.word) },
      ],
    }));
  }, undefined, suscribir);
}
