// Corrector ortográfico del núcleo, en el idioma de la obra (Project.lang), no en el de la interfaz.
// Diccionarios Hunspell de los paquetes dictionary-<código> (wooorm/dictionaries): español e inglés van dentro de la app;
// los demás se bajan de jsDelivr la primera vez y se guardan en IndexedDB (después funciona sin conexión).
// El diccionario se compila y consulta en un Web Worker (spellWorker.ts): la interfaz no se congela.
import { decorar } from "./comun/decorar";
import { fallos, palabrasDe } from "./comun/revisar";
import { idbGet, idbSet } from "./store";
import { anotar } from "./diagnostico";
import { namesOf, type Card } from "./tree";
import { t } from "./i18n";
import { SPELL_LANGS, langName } from "./lenguas";
import esAff from "../node_modules/dictionary-es/index.aff?url";
import esDic from "../node_modules/dictionary-es/index.dic?url";
import enAff from "../node_modules/dictionary-en/index.aff?url";
import enDic from "../node_modules/dictionary-en/index.dic?url";

export { SPELL_LANGS, langName };

const LOCAL: Record<string, string[]> = { es: [esAff, esDic], en: [enAff, enDic] };
const texto = (u: string) => fetch(u).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text(); });
export async function diccionario(code: string): Promise<string[]> { // [aff, dic]; el plugin de idiomas lo usa como base
  if (LOCAL[code]) return Promise.all(LOCAL[code].map(texto));
  const key = "dic:" + code;
  const hit = await idbGet<string[]>(key).catch((e) => anotar("diccionario.leer", e));
  if (hit) return hit;
  const base = `https://cdn.jsdelivr.net/npm/dictionary-${code.toLowerCase()}/index.`;
  const r = await Promise.all([texto(base + "aff"), texto(base + "dic")]);
  idbSet(key, r).catch((e) => anotar("diccionario.guardar", e)); // sin almacenamiento: se vuelve a bajar la próxima vez
  return r;
}

// Corrector de un idioma en su worker. `correct` es síncrono (lo exige el subrayado): responde con lo que ya sabe y
// pregunta al worker las palabras nuevas en lote; cuando hay respuestas con errores avisa a `oyentes` para redibujar.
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

// Palabras que el usuario añade al diccionario, por idioma (solo en este equipo).
const clave = (lang: string) => "shakes-diccionario-" + lang;
const propias = (lang: string): string[] => { try { return JSON.parse(localStorage.getItem(clave(lang)) ?? "[]"); } catch { return []; } };
const aprender = (lang: string, ...ws: string[]) => { try { localStorage.setItem(clave(lang), JSON.stringify([...new Set([...propias(lang), ...ws.map((w) => w.toLowerCase())])])); } catch { /* sin almacenamiento: solo vale esta sesión */ } };

const PREFIJO = clave("");
// Todas las palabras propias, por idioma: van en la copia completa del proyecto. Al abrirla se suman a las de este equipo.
export function leerDiccionario(): Record<string, string[]> {
  try { return Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith(PREFIJO)).map((k) => [k.slice(PREFIJO.length), propias(k.slice(PREFIJO.length))])); } catch { return {}; }
}
export const sumarDiccionario = (d: Record<string, string[]>) => { for (const [lang, ws] of Object.entries(d)) if (ws.length) aprender(lang, ...ws); };

// Extensión del editor: subraya en rojo lo que el diccionario de `idioma()` no conoce (nombres y apodos de fichas nunca).
// `idioma()` null: corrector apagado. Al encenderlo o apagarlo, `recalcular(view, "ortografia")`: el editor sigue siendo el mismo.
export function ortografia(idioma: () => string | null, cards: () => Card[], onError: (msg: string) => void) {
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
    corrector(nuevo).then((s) => { if (lang !== nuevo) return; sp = s; if (refrescar) { s.oyentes.add(refrescar); refrescar(); } }, () => { if (lang === nuevo) onError(t("sp.fail", { l: langName(nuevo) })); });
  }
  const suscribir = (f: () => void) => { refrescar = f; sp?.oyentes.add(f); return () => { sp?.oyentes.delete(f); if (refrescar === f) refrescar = null; }; };
  return decorar("ortografia", (text) => {
    seguir();
    if (!sp) return [];
    const dicLang = lang!, cs = cards();
    if (fichas !== cs) { fichas = cs; deFichas = palabrasDe(cs.flatMap((c) => namesOf(c))); }
    const dic = sp;
    const conocidas = deFichas.size ? new Set([...deFichas, ...extra]) : extra;
    return fallos(text, dic, conocidas).map((f) => ({
      from: f.from, to: f.to, class: "ortografia", title: t("sp.title"),
      lazy: () => dic.suggest(f.word),
      accion: { label: t("sp.add", { w: f.word }), run: () => { aprender(dicLang, f.word); extra = new Set(propias(dicLang)); } },
    }));
  }, undefined, suscribir);
}
