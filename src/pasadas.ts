// Revisión editorial por pasadas (EDT-02, EDT-03). Cada regla tiene versión: si la regla cambia, sube su versión y lo ignorado
// con la anterior se vuelve a mostrar. Lo propio del proyecto vive en `project.ext.editorial`. Test: node src/pasadas.test.ts
import { lint } from "../plugins/herramientas/linter-estilo/reglas.ts";
import { paras } from "../plugins/herramientas/_comun/texto.ts";
import { countWords, scenes } from "./tree.ts";
import type { Node } from "./tree.ts";

export const PASADAS = ["estructura", "ritmo", "estilo", "correccion"] as const; // de lo grande a lo pequeño
export type Pasada = (typeof PASADAS)[number];
export const GRAVEDADES = ["alta", "media", "baja"] as const;
export type Gravedad = (typeof GRAVEDADES)[number];
export interface Regla { id: string; version: number; pasada: Pasada; gravedad: Gravedad; es: string; en: string; lint?: string } // lint: tipo del linter (solo español)

export const REGLAS: Regla[] = [
  { id: "ED-VACIO", version: 1, pasada: "estructura", gravedad: "alta", es: "El capítulo no tiene texto.", en: "The chapter has no text." },
  { id: "ED-CORTO", version: 1, pasada: "estructura", gravedad: "baja", es: "El capítulo es mucho más corto que los demás.", en: "The chapter is much shorter than the others." },
  { id: "ED-REPETIDO", version: 1, pasada: "estructura", gravedad: "media", es: "Hay un párrafo largo repetido.", en: "A long paragraph is repeated." },
  { id: "ED-LARGA", version: 1, pasada: "ritmo", gravedad: "media", es: "Frase muy larga.", en: "Very long sentence.", lint: "larga" },
  { id: "ED-INICIO", version: 1, pasada: "ritmo", gravedad: "baja", es: "Varias frases empiezan igual.", en: "Several sentences start the same way.", lint: "inicio" },
  { id: "ED-ADVERBIO", version: 1, pasada: "estilo", gravedad: "baja", es: "Adverbio en -mente.", en: "Adverb ending in -mente.", lint: "adverbio" },
  { id: "ED-PASIVA", version: 1, pasada: "estilo", gravedad: "baja", es: "Voz pasiva.", en: "Passive voice.", lint: "pasiva" },
  { id: "ED-VAGO", version: 1, pasada: "estilo", gravedad: "baja", es: "Palabra vaga.", en: "Vague word.", lint: "vago" },
  { id: "ED-GRAMATICA", version: 1, pasada: "correccion", gravedad: "alta", es: "Posible error gramatical.", en: "Possible grammar error.", lint: "gramatica" },
  { id: "ED-TIPOGRAFIA", version: 1, pasada: "correccion", gravedad: "media", es: "Tipografía.", en: "Typography.", lint: "tipografia" },
  { id: "ED-GRAFIA", version: 1, pasada: "correccion", gravedad: "alta", es: "Grafía distinta de la que fija este proyecto.", en: "Spelling differs from the one this project sets." },
];

export interface Grafia { id: string; de: string; a: string } // «quizás» -> «quizá»
export interface Editorial { ignorados: string[]; apagadas: string[]; gravedad: Record<string, Gravedad>; grafias: Grafia[] }
export interface HallazgoEd { clave: string; regla: string; gravedad: Gravedad; escenaId: string; cita: string; mensaje: string; sug?: string[] }

const cadenas = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
export function leerEditorial(ext: Record<string, any> | undefined): Editorial {
  const e = ext?.editorial;
  return {
    ignorados: cadenas(e?.ignorados), apagadas: cadenas(e?.apagadas),
    gravedad: Object.fromEntries(Object.entries(e?.gravedad && typeof e.gravedad === "object" ? e.gravedad : {}).filter(([, v]) => GRAVEDADES.includes(v as Gravedad))) as Record<string, Gravedad>,
    grafias: Array.isArray(e?.grafias) ? e.grafias.filter((g: any) => g && typeof g.id === "string" && typeof g.de === "string" && g.de && typeof g.a === "string") : [],
  };
}

const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Una regla apagada o un hallazgo ignorado no sale. `en`: idioma de la interfaz; `lang`: idioma de la obra.
export function pasar(obra: Node, pasada: Pasada, cfg: Editorial, o: { lang?: string; en?: boolean; capitulos?: Node[] } = {}): HallazgoEd[] {
  const todos = scenes(obra).map((s) => s.scene), lista = o.capitulos ?? todos;
  const espanol = /^es(-|$)/i.test(o.lang ?? "es");
  const activas = new Map(REGLAS.filter((r) => r.pasada === pasada && !cfg.apagadas.includes(r.id) && (espanol || !r.lint)).map((r) => [r.id, r]));
  const ignorados = new Set(cfg.ignorados), veces = new Map<string, number>(), out: HallazgoEd[] = [];
  const add = (id: string, escenaId: string, cita: string, detalle = "", sug?: string[]) => {
    const r = activas.get(id);
    if (!r) return;
    // La clave lleva la versión de la regla y el texto señalado, no su posición: añadir un párrafo antes no revive lo ignorado.
    const base = `${r.id}@${r.version}:${escenaId}:${cita}`, n = (veces.get(base) ?? 0) + 1;
    veces.set(base, n);
    const clave = n > 1 ? `${base}#${n}` : base;
    if (!ignorados.has(clave)) out.push({ clave, regla: r.id, gravedad: cfg.gravedad[r.id] ?? r.gravedad, escenaId, cita, mensaje: detalle || (o.en ? r.en : r.es), ...(sug?.length ? { sug } : {}) });
  };
  if (pasada === "estructura") {
    const pedidos = new Set(lista.map((c) => c.id)), vistos = new Set<string>();
    const largos = todos.map((c) => countWords(c.content)).filter(Boolean).sort((a, b) => a - b), mediana = largos[largos.length >> 1] ?? 0;
    for (const c of todos) for (const p of paras(c.content)) if (p.length > 120) { if (!vistos.has(p)) vistos.add(p); else if (pedidos.has(c.id)) add("ED-REPETIDO", c.id, p.slice(0, 160)); }
    for (const c of lista) {
      const n = countWords(c.content);
      if (!n) add("ED-VACIO", c.id, "");
      else if (largos.length >= 4 && n < mediana * 0.2) add("ED-CORTO", c.id, "");
    }
    return out;
  }
  const deLint = new Map([...activas.values()].filter((r) => r.lint).map((r) => [r.lint!, r.id]));
  const grafias = activas.has("ED-GRAFIA") ? cfg.grafias.map((g) => ({ g, re: new RegExp(`(?<![\\p{L}\\p{N}])${literal(g.de)}(?![\\p{L}\\p{N}])`, "giu") })) : [];
  for (const c of lista) for (const p of paras(c.content)) {
    if (deLint.size) for (const t of lint(p)) { const id = deLint.get(t.tipo); if (id) add(id, c.id, p.slice(t.from, t.to).slice(0, 200), o.en ? "" : t.msg, t.sug); }
    for (const { g, re } of grafias) for (const m of p.matchAll(re)) if (m[0] !== g.a) add("ED-GRAFIA", c.id, m[0], "", [g.a]);
  }
  return out;
}

export const ignorar = (e: Editorial, clave: string): Editorial => (e.ignorados.includes(clave) ? e : { ...e, ignorados: [...e.ignorados, clave] });
export const alternar = (e: Editorial, regla: string): Editorial => ({ ...e, apagadas: e.apagadas.includes(regla) ? e.apagadas.filter((x) => x !== regla) : [...e.apagadas, regla] });
export function anadirGrafia(e: Editorial, de: string, a: string, id = crypto.randomUUID()): Editorial {
  const d = de.trim(), b = a.trim();
  return !d || !b || d === b ? e : { ...e, grafias: [...e.grafias.filter((g) => g.de.toLowerCase() !== d.toLowerCase()), { id, de: d, a: b }] };
}
