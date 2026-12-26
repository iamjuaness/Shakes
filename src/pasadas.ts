// The editorial review (LEN-01, LEN-05, UNI-05, UNI-06): the findings of a chapter, what the writer ignores and the profiles of rules.
// The analysis gives all the findings. `visibles` takes out the ones that the writer does not want, so a change of the rules needs no new analysis.
// What belongs to the project is in `project.ext.editorial`. Test: node src/pasadas.test.ts
import { bloquesDe } from "./bloques.ts";
import { contextoDe, type Lengua } from "./lengua/idiomas.ts";
import { GRAVEDADES, PASADAS, conCaso, revisar, type Bilingue, type Familia, type Gravedad, type Hallazgo, type Pasada, type ReglaLengua } from "./lengua/motor.ts";
import { revisarEscena } from "./lengua/narracion.ts";
import { estiloDe } from "./tipografia.ts";
import { countWords, type Node } from "./tree.ts";

export { GRAVEDADES, PASADAS, type Gravedad, type Pasada };

export type ReglaEd = Omit<ReglaLengua, "buscar" | "idiomas" | "ejemplo"> & { ejemplo?: ReglaLengua["ejemplo"] };
const regla = (id: string, familia: Familia, pasada: Pasada, gravedad: Gravedad, es: string, en: string, ejemplo?: ReglaLengua["ejemplo"]): ReglaEd => ({ id, version: 1, familia, pasada, gravedad, porque: { es, en }, ...(ejemplo ? { ejemplo } : {}) });
// The rules that need more than one paragraph, or the style sheet.
const DE_OBRA: ReglaEd[] = [
  regla("ED-VACIO", "estructura", "estructura", "alta", "El capítulo no tiene texto.", "The chapter has no text."),
  regla("ED-CORTO", "estructura", "estructura", "baja", "El capítulo es mucho más corto que los demás.", "The chapter is much shorter than the others."),
  regla("ED-REPETIDO", "estructura", "estructura", "media", "Hay un párrafo largo repetido.", "A long paragraph is repeated."),
  regla("ED-GRAFIA", "grafia", "correccion", "alta", "La hoja de estilo de esta obra pide otra grafía.", "The style sheet of this work sets another spelling."),
  regla("ED-NUMERO", "grafia", "correccion", "baja", "La hoja de estilo de esta obra pide este número en letra.", "The style sheet of this work sets this number in words."),
];
const DE_ESCENA: ReglaEd[] = [
  regla("tiempo", "narrativa", "estilo", "media", "Salto de tiempo verbal dentro de la escena.", "Tense shift inside the scene.", { mal: "Entró y miró. Ahora abre y sale.", bien: "Entró y miró. Luego abrió y salió." }),
  regla("narrador", "narrativa", "estilo", "media", "Salto de narrador dentro de la escena.", "Change of narrator inside the scene.", { mal: "Ella salió. Yo cerré mi puerta.", bien: "Ella salió y cerró su puerta." }),
  regla("cabeza", "narrativa", "estilo", "baja", "La escena cuenta por dentro a más de un personaje.", "The scene is inside more than one character.", { mal: "Ana pensó en irse. Luis sintió miedo.", bien: "Ana pensó en irse. Luis se encogió." }),
];
// All the rules that work in a language, with the ones that the app adds.
export const reglasDe = (l: Pick<Lengua, "idioma" | "reglas">): ReglaEd[] => [...DE_OBRA, ...l.reglas, ...(l.idioma === "es" || l.idioma === "en" ? DE_ESCENA : [])];

export interface Grafia { id: string; de: string; a: string } // «quizás» -> «quizá», and also «reino» -> «Reino»
interface Ajuste { apagadas: string[]; gravedad: Record<string, Gravedad> }
export interface Perfil { id: string; nombre: string; base: string } // a profile of the writer. base: the one of the app that it starts from
// `apagadas` and `gravedad` are the changes to the profile that is on. `guardados` has the changes to the others.
export interface Editorial extends Ajuste {
  ignorados: string[]; grafias: Grafia[]; numeros: number; // numeros: up to this one, a number is in words. 0: no rule
  perfil: { actual: string; propios: Perfil[]; guardados: Record<string, Ajuste> };
  hechos: string[]; notas: Record<string, string>; // the plan step by step
}
export interface HallazgoEd extends Omit<Hallazgo, "from" | "to"> { clave: string; vieja: string; escenaId: string; bloque: number; from: number; to: number; antes: string; cita: string; despues: string }

const esObjeto = (x: unknown): x is Record<string, any> => !!x && typeof x === "object" && !Array.isArray(x);
const cadenas = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
const deTexto = (x: unknown) => Object.fromEntries(Object.entries(esObjeto(x) ? x : {}).filter(([, v]) => typeof v === "string")) as Record<string, string>;
const ajuste = (x: any): Ajuste => ({ apagadas: cadenas(x?.apagadas), gravedad: Object.fromEntries(Object.entries(deTexto(x?.gravedad)).filter(([, v]) => GRAVEDADES.includes(v as Gravedad))) as Record<string, Gravedad> });
export const LIMITES = [0, 9, 10, 20, 30, 99] as const; // the limits for the numbers in words
export function leerEditorial(ext: Record<string, any> | undefined): Editorial {
  const e = esObjeto(ext?.editorial) ? ext!.editorial : {}, p = esObjeto(e.perfil) ? e.perfil : {};
  const propios: Perfil[] = (Array.isArray(p.propios) ? p.propios : []).filter((x: any) => x && typeof x.id === "string" && typeof x.nombre === "string").map((x: any) => ({ id: x.id, nombre: x.nombre, base: x.base in INTEGRADOS ? x.base : "narrativa" }));
  return {
    ignorados: cadenas(e.ignorados), ...ajuste(e), numeros: LIMITES.includes(e.numeros) ? e.numeros : 0,
    grafias: Array.isArray(e.grafias) ? e.grafias.filter((g: any) => g && typeof g.id === "string" && typeof g.de === "string" && g.de && typeof g.a === "string") : [],
    perfil: { actual: p.actual in INTEGRADOS || propios.some((x) => x.id === p.actual) ? p.actual : "narrativa", propios, guardados: Object.fromEntries(Object.entries(esObjeto(p.guardados) ? p.guardados : {}).map(([k, v]) => [k, ajuste(v)])) },
    hechos: cadenas(e.hechos), notas: deTexto(e.notas),
  };
}

// ---------- Profiles (LEN-06) ----------
type Juicio = (r: ReglaEd) => Gravedad | null; // null: the rule is off
const cambia = (de: Record<string, Gravedad | null>): Juicio => (r) => { const v = de[r.id] !== undefined ? de[r.id] : de[r.familia]; return v === undefined ? r.gravedad : v; };
const DIALOGO = { "raya-inicio": null, "acotacion-punto": null, "acotacion-mayus": null }; // a dash at the start is an item of a list there
export const INTEGRADOS: Record<string, Juicio> = {
  narrativa: (r) => r.gravedad,
  borrador: (r) => (r.pasada === "correccion" && r.gravedad === "alta" ? "alta" : null), // while the text is new, only the errors
  academico: cambia({ narrativa: null, "ED-ADVERBIO": null, "en-adverbio": null, "ED-PASIVA": null, "en-pasiva": null, repeticion: null, "ED-VAGO": "media", "ED-LARGA": "baja", muletilla: "media", ...DIALOGO }),
  periodistico: cambia({ narrativa: null, "ED-LARGA": "alta", "ED-PASIVA": "media", "en-pasiva": "media", "ED-ADVERBIO": "media", "en-adverbio": "media", "ED-VAGO": "media", cliche: "media", "en-cliche": "media", muletilla: "media" }),
};
const baseDe = (e: Editorial, id = e.perfil.actual) => (id in INTEGRADOS ? id : e.perfil.propios.find((p) => p.id === id)?.base ?? "narrativa");
// How much a rule matters with the profile that is on. null: the rule is off.
export const gravedadDe = (r: ReglaEd, e: Editorial): Gravedad | null => (e.apagadas.includes(r.id) ? null : e.gravedad[r.id] ?? INTEGRADOS[baseDe(e)](r));
const guardar = (e: Editorial) => ({ ...e.perfil.guardados, [e.perfil.actual]: { apagadas: e.apagadas, gravedad: e.gravedad } });
export function elegirPerfil(e: Editorial, id: string): Editorial {
  const { [id]: suyo, ...guardados } = guardar(e);
  return id === e.perfil.actual ? e : { ...e, ...(suyo ?? { apagadas: [], gravedad: {} }), perfil: { ...e.perfil, actual: id, guardados } };
}
// The new profile starts with the rules that are on now. After that, a change of a rule goes to it.
export function crearPerfil(e: Editorial, nombre: string, id: string = crypto.randomUUID()): Editorial {
  const n = nombre.trim();
  return n ? { ...e, perfil: { actual: id, propios: [...e.perfil.propios, { id, nombre: n, base: baseDe(e) }], guardados: guardar(e) } } : e;
}
export function borrarPerfil(e: Editorial, id: string): Editorial {
  const x = e.perfil.actual === id ? elegirPerfil(e, baseDe(e)) : e, { [id]: _, ...guardados } = x.perfil.guardados;
  return { ...x, perfil: { ...x.perfil, propios: x.perfil.propios.filter((p) => p.id !== id), guardados } };
}
export function alternar(e: Editorial, r: ReglaEd): Editorial {
  if (gravedadDe(r, e)) return { ...e, apagadas: [...e.apagadas, r.id] };
  const x = { ...e, apagadas: e.apagadas.filter((k) => k !== r.id) };
  return gravedadDe(r, x) ? x : { ...x, gravedad: { ...x.gravedad, [r.id]: r.gravedad } }; // the profile has it off
}

// ---------- What the writer ignores (LEN-05) ----------
// A key has the version of the rule and the text, but not the position: a new paragraph before it changes nothing. If a rule changes, its
// version goes up and its findings come back. With `#*`, the key is for all the places of the chapter, or of the work.
const plana = (s: string) => s.replace(/\u00a0/g, " ");
const base = (r: { id: string; version: number }, cap: string, cita: string) => `${r.id}@${r.version}:${cap}:${cita}`;
const amplia = (r: { id: string; version: number }, cap: string, cita: string) => `${base(r, cap, plana(cita).toLowerCase())}#*`;
export type Ambito = "aqui" | "capitulo" | "obra";
export const claveDe = (r: ReglaEd, h: Pick<HallazgoEd, "clave" | "escenaId" | "cita">, donde: Ambito) => (donde === "aqui" ? h.clave : amplia(r, donde === "obra" ? "*" : h.escenaId, h.cita));
export const ignorar = (e: Editorial, clave: string): Editorial => (e.ignorados.includes(clave) ? e : { ...e, ignorados: [...e.ignorados, clave] });

// Whether a finding is in the list of the ignored ones, also with a key of the tool «Mesa de edición» (`vieja`, without the rule).
export function filtroIgnorados(ignorados: string[]): (r: ReglaEd, h: Pick<HallazgoEd, "clave" | "vieja" | "escenaId" | "cita">) => boolean {
  if (!ignorados.length) return () => false;
  const no = new Set(ignorados.map(plana));
  return (r, h) => no.has(plana(h.clave)) || no.has(amplia(r, h.escenaId, h.cita)) || no.has(amplia(r, "*", h.cita)) || [r.id, ...(r.viejas ?? [])].some((id) => no.has(plana(h.vieja.replace("|", `|${id}|`))));
}
// The findings that the writer wants to see, with how much each one matters.
export function visibles(lista: HallazgoEd[], reglas: Map<string, ReglaEd>, e: Editorial): (HallazgoEd & { gravedad: Gravedad })[] {
  const no = filtroIgnorados(e.ignorados), de = new Map([...reglas].map(([id, r]) => [id, gravedadDe(r, e)]));
  return lista.flatMap((h) => { const g = de.get(h.regla), r = reglas.get(h.regla); return g && r && !no(r, h) ? [{ ...h, gravedad: g }] : []; });
}

// ---------- Analysis ----------
export interface DatosRevision { lang: string; ext?: Record<string, any>; grafias: Grafia[]; numeros: number; personajes: string[][] } // ext: the typography. personajes: the names of each one
const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const INICIO = /(?:^|[.!?…:]["»”)]*\s+)[\s—–«“"„¿¡(]*$/;
const CON_CIFRA = /(?:cap[íi]tulos?|chapters?|p[áa]ginas?|pages?|kapitel|seiten?|cap[íi]tulo|chapitres?|n[úu]mero|number|numéro|nummer|art[íi]culo|article|figura|figure|tabla|table|n\.?º|nº|n°)\s*$/iu;
const UNIDAD = /^\s*(?:[%‰°ºª€$£]|(?:km|m|cm|mm|kg|g|mg|l|ml|h|min|s|am|pm|a\.\s?m|p\.\s?m|uhr|heures?)(?![\p{L}])|(?:de |of |de l'an )?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|january|february|march|april|may|june|july|august|september|october|november|december|janeiro|fevereiro|março|maio|junho|julho|setembro|outubro|novembro|dezembro|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)(?![\p{L}]))/iu;
// The rules of the style sheet: the spellings, the capitals and the numbers.
function hoja(grafias: Grafia[], numeros: number): (t: string) => Hallazgo[] {
  const de = grafias.map((g) => ({ g, re: new RegExp(`(?<![\\p{L}\\p{N}])${literal(g.de)}(?![\\p{L}\\p{N}])`, g.de.toLowerCase() === g.a.toLowerCase() ? "gu" : "giu") }));
  return (t) => [
    ...de.flatMap(({ g, re }) => [...t.matchAll(re)].flatMap((m) => {
      const sug = conCaso(m[0], g.a), ya = m[0] === g.a || (sug === m[0] && INICIO.test(t.slice(0, m.index!))); // a capital at the start of a sentence is correct
      return ya ? [] : [{ regla: "ED-GRAFIA", from: m.index!, to: m.index! + m[0].length, sug: [sug === m[0] ? g.a : sug] }];
    })),
    ...(numeros ? [...t.matchAll(/(?<![\p{L}\p{N}]|[\p{L}\p{N}][.,:/-]|[$€£#])\d{1,2}(?![\p{L}\p{N}]|[.,:/-]\d)/gu)].filter((m) => Number(m[0]) <= numeros && !CON_CIFRA.test(t.slice(0, m.index!)) && !UNIDAD.test(t.slice(m.index! + m[0].length))).map((m) => ({ regla: "ED-NUMERO", from: m.index!, to: m.index! + m[0].length })) : []),
  ];
}

// A finding with its text. `vieja` is the key of the retired tool, without the id of the rule.
function hallazgo(cap: string, bloque: number, texto: string, h: Hallazgo, r: ReglaEd): HallazgoEd {
  const { regla: _, from, to, ...resto } = h, antes = texto.slice(Math.max(0, from - 45), from), todo = texto.slice(from, to), cita = todo.slice(0, 200);
  return { ...resto, regla: r.id, from, to, clave: base(r, cap, cita), vieja: `${cap}|${antes.slice(-15)}|${todo.slice(0, 40)}`, escenaId: cap, bloque, antes, cita, despues: texto.slice(to, to + 45) };
}
// The keys of the same text in the same chapter get a number: «#2», «#3».
function numerar(lista: HallazgoEd[]): HallazgoEd[] {
  const veces = new Map<string, number>();
  return lista.map((h) => { const n = (veces.get(h.clave) ?? 0) + 1; veces.set(h.clave, n); return n > 1 ? { ...h, clave: `${h.clave}#${n}` } : h; });
}

// All the findings of the passes rhythm, style and proofreading in one chapter.
export function revisarCapitulo(cap: Pick<Node, "id" | "content">, l: Lengua, d: DatosRevision): HallazgoEd[] {
  const html = cap.content ?? "", bloques = bloquesDe(html), reglas = new Map(reglasDe(l).map((r) => [r.id, r])), ctx = contextoDe(d.lang, l, estiloDe(d.lang, d.ext)), deHoja = hoja(d.grafias, d.numeros);
  const crudos = bloques.map((b, i): Hallazgo[] => (b.codigo ? [] : [...revisar(b.texto, bloques[i - 1]?.texto ?? "", l.reglas, ctx), ...deHoja(b.texto)]));
  let i = 0;
  for (const escena of html.split(/<hr\b(?![^>]* data-salto)[^>]*>/i)) {
    const n = bloquesDe(escena).length, suyos = bloques.slice(i, i + n).map((b, k) => ({ texto: b.texto, bloque: i + k })).filter((x) => x.texto.trim());
    for (const { bloque, msg, ...a } of revisarEscena(suyos, d.lang, d.personajes)) crudos[bloque]?.push({ ...a, detalle: msg });
    i += n;
  }
  return numerar(crudos.flatMap((hs, n) => hs.sort((a, b) => a.from - b.from || a.to - b.to).map((h) => hallazgo(cap.id, n, bloques[n].texto, h, reglas.get(h.regla)!))));
}

// The pass «Estructura» compares the chapters. `resumir` keeps what it needs of each one, so it does not read again a chapter that did not change.
export interface Resumen { palabras: number; largos: { texto: string; bloque: number }[] }
export const resumir = (cap: Pick<Node, "content">): Resumen => ({ palabras: countWords(cap.content), largos: bloquesDe(cap.content).flatMap((b, bloque) => (b.texto.trim().length > 120 ? [{ texto: b.texto.trim(), bloque }] : [])) });
export function estructura(caps: { id: string; r: Resumen }[]): HallazgoEd[] {
  const reglas = new Map(DE_OBRA.map((r) => [r.id, r])), vistos = new Set<string>(), con = caps.map((c) => c.r.palabras).filter(Boolean).sort((a, b) => a - b), mediana = con[con.length >> 1] ?? 0;
  const uno = (id: string, regla: string, texto = "", bloque = 0) => hallazgo(id, bloque, texto, { regla, from: 0, to: Math.min(texto.length, 160) }, reglas.get(regla)!);
  return numerar(caps.flatMap(({ id, r }) => [
    ...r.largos.flatMap((p) => (vistos.has(p.texto) ? [uno(id, "ED-REPETIDO", p.texto, p.bloque)] : (vistos.add(p.texto), []))),
    ...(!r.palabras ? [uno(id, "ED-VACIO")] : con.length >= 4 && r.palabras < mediana * 0.2 ? [uno(id, "ED-CORTO")] : []),
  ]));
}

// The safe fixes of a chapter that do not overlap: `editar` (bloques.ts) puts them in the text.
export function seguras(lista: HallazgoEd[]): HallazgoEd[] {
  let bloque = -1, libre = 0;
  return lista.filter((h) => h.segura && h.sug?.length).filter((h) => {
    if (h.bloque !== bloque) { bloque = h.bloque; libre = 0; }
    if (h.from < libre) return false;
    libre = h.to;
    return true;
  });
}

export function anadirGrafia(e: Editorial, de: string, a: string, id: string = crypto.randomUUID()): Editorial {
  const d = de.trim(), b = a.trim();
  return !d || !b || d === b ? e : { ...e, grafias: [...e.grafias.filter((g) => g.de.toLowerCase() !== d.toLowerCase()), { id, de: d, a: b }] };
}

export const texto = (b: Bilingue, en: boolean) => (en ? b.en : b.es);
