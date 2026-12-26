// The marks of the review in the editor: grammar, style, repetitions and filler words (UNI-05, UNI-06). The rules are the same as in the panel.
import type { Extension } from "@tiptap/react";
import { L } from "./comun/idioma";
import { decorar, type Span } from "./comun/decorar";
import { sinonimos, usarTesauro } from "./comun/sinonimos";
import { anotar } from "./diagnostico";
import { cargarLengua, contextoDe, idiomaDe, lenguaLista, type Lengua } from "./lengua/idiomas";
import { revisar, type Contexto, type Hallazgo, type ReglaLengua } from "./lengua/motor";
import { claveDe, filtroIgnorados, gravedadDe, ignorar, leerEditorial, type Ambito, type Editorial, type ReglaEd } from "./pasadas";
import type { Marca } from "./resaltar";
import { t } from "./i18n";
import type { Estilo } from "./tipografia";
import type { Project } from "./tree";

export type MarcaLengua = Extract<Marca, "gramatica" | "estilo" | "repeticiones" | "muletillas">;
export const MARCAS_LENGUA: MarcaLengua[] = ["gramatica", "estilo", "repeticiones", "muletillas"];
// A language without a file of its own has only the shared rules: there is nothing to mark for the other two.
export const hayMarca = (m: MarcaLengua, lang: string) => m === "gramatica" || m === "repeticiones" || !!idiomaDe(lang);
const marcaDe = (r: ReglaLengua): MarcaLengua => (r.familia === "muletilla" ? "muletillas" : r.familia === "repeticion" ? "repeticiones" : r.pasada === "correccion" ? "gramatica" : "estilo");
const CLASE: Record<string, string> = { "ED-LARGA": "lint-larga", "ED-INICIO": "lint-inicio", "ED-ADVERBIO": "lint-adverbio", "en-adverbio": "lint-adverbio", "ED-PASIVA": "lint-pasiva", "en-pasiva": "lint-pasiva" };
const clase = (r: ReglaLengua) => CLASE[r.id] ?? (r.familia === "muletilla" ? "muleti" : r.familia === "repeticion" ? "repe" : r.familia === "tipografia" ? "lint-tipografia" : r.pasada === "correccion" ? "lint-gramatica" : "lint-vago");

// The large thesaurus (OpenThesaurus, LGPL) is a file of the app. Without it, the short list of the app gives the synonyms.
let tesauro: Promise<void> | undefined;
const conTesauro = () => (tesauro ??= fetch("tesauro-es.txt").then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then(usarTesauro).catch((e) => { tesauro = undefined; anotar("tesauro", e); }));

export interface DatosMarcas { lang: string; capId: string; estilo: Estilo; ext: Record<string, any> | undefined; cambiar: (f: (p: Project) => Project) => void }
export function marcasLengua(lang: string, datos: () => DatosMarcas): Extension[] {
  const espanol = idiomaDe(lang) === "es", listo = cargarLengua(lang).catch((e) => anotar("lengua.cargar", e));
  // The configuration is read again only when it changes, and not for each paragraph.
  let de: unknown = NaN, cfg: Editorial, no: ReturnType<typeof filtroIgnorados>, activas = new Map<MarcaLengua, ReglaLengua[]>(), lengua: Lengua | null = null, estilo: Estilo | null = null, ctx: Contexto;
  const poner = (l: Lengua, d: DatosMarcas) => {
    if (de === d.ext?.editorial && lengua === l && estilo === d.estilo) return;
    de = d.ext?.editorial; lengua = l; estilo = d.estilo;
    cfg = leerEditorial(d.ext); no = filtroIgnorados(cfg.ignorados); ctx = contextoDe(lang, l, d.estilo);
    activas = new Map(MARCAS_LENGUA.map((m) => [m, l.reglas.filter((r) => marcaDe(r) === m && gravedadDe(r, cfg))]));
  };
  const tramo = (m: string, r: ReglaLengua, h: Hallazgo, texto: string, previo: string, capId: string, cambiar: DatosMarcas["cambiar"]): Span[] => {
    // shortcut: the paragraph does not know how many times the chapter has the same text before it. Thus a finding that is ignored «here»
    // hides all its equals of the chapter in the editor. The panel hides only that one. Give `decorar` the chapter if somebody misses a mark.
    const cita = texto.slice(h.from, h.to), base = `${r.id}@${r.version}:${capId}:${cita.slice(0, 200)}`, x = { clave: base, vieja: `${capId}|${texto.slice(Math.max(0, h.from - 15), h.from)}|${cita.slice(0, 40)}`, escenaId: capId, cita: cita.slice(0, 200) };
    if (no(r, x)) return [];
    const callar = (donde: Ambito) => () => cambiar((p) => ({ ...p, ext: { ...p.ext, editorial: ignorar(leerEditorial(p.ext), claveDe(r as ReglaEd, x, donde)) } }));
    const sinonimo = espanol && r.familia === "repeticion";
    return [{
      from: h.from, to: h.to, class: clase(r), title: h.detalle ? L(h.detalle.es, h.detalle.en) : L(r.porque.es, r.porque.en), sug: h.sug?.slice(0, 5),
      attrs: m === "gramatica" ? { "aria-invalid": "grammar" } : { role: "mark" }, // a screen reader says «grammar error», or that the text has a mark and its title
      ...(sinonimo ? { learn: cita.toLowerCase(), lazy: async () => { await conTesauro(); return sinonimos(cita, { antes: (previo + "\n" + texto.slice(0, h.from)).slice(-120), despues: texto.slice(h.to, h.to + 120) }); } } : {}),
      acciones: [{ label: t("ed.ignorar.capitulo"), run: callar("capitulo") }, { label: t("ed.ignorar.obra"), run: callar("obra") }],
    }];
  };
  return MARCAS_LENGUA.filter((m) => hayMarca(m, lang)).map((m) => decorar(m, (texto, previo) => {
    const l = lenguaLista(lang), d = datos();
    if (!l) return [];
    poner(l, d);
    const reglas = activas.get(m)!, de = new Map(reglas.map((r) => [r.id, r]));
    return reglas.length ? revisar(texto, previo, reglas, ctx).flatMap((h) => tramo(m, de.get(h.regla)!, h, texto, previo, d.capId, d.cambiar)) : [];
  }, listo));
}
