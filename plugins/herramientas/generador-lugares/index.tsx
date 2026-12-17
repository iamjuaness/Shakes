// Generador de lugares infinitos: un panel con ajustes opcionales y un árbol que se explora sin fin.
import { useState } from "react";
import type { Card } from "../../../src/tree";
import type { ToolHost, ToolPlugin } from "../types";
import { CULTURAS, EPOCAS, culturasDe, type Epoca } from "../_comun/nombres";
import { GENEROS, type GeneroHistoria } from "../taller-creativo/datos";
import { CLIMAS, CLIMA_TXT, TONOS, TONO_TXT, aFichas, contenido, lugarProfundo, nombreTipo, raices, type Clima, type Opc, type Sitio, type Tono } from "./lugares";
import { mundoDe } from "../taller-creativo/crear";

interface Ajustes { genero: GeneroHistoria; epoca: Epoca; cultura: string }
const DEF: Ajustes = { genero: "fantasia", epoca: "fantasia", cultura: "" };
const L = (h: ToolHost, es: string, en: string) => (h.lang === "en" ? en : es);
const lado = (s: string, h: ToolHost) => s.split("|")[h.lang === "en" ? 1 : 0];
// Comparte los ajustes con el Taller creativo si existen: la misma historia, los mismos lugares.
const ajustes = (h: ToolHost): Ajustes => ({ ...DEF, ...h.project.ext?.taller, ...h.project.ext?.lugares });

function Nodo({ s, o, h, explorado, abrir, guardados, guardar, nivel }: {
  s: Sitio; o: Opc; h: ToolHost; explorado: Map<string, Sitio[]>; abrir: (s: Sitio) => void; guardados: Set<string>; guardar: (s: Sitio, todo: boolean) => void; nivel: number;
}) {
  const hijos = explorado.get(s.id);
  const mundo = mundoDe(o.genero, o.epoca);
  return (
    <div className="lg-nodo" style={{ marginLeft: nivel ? 14 : 0 }}>
      <div className="lg-cab">
        <b>{s.card.name}</b>
        <span className="muted"> · {nombreTipo(s.tipo, mundo, h.lang === "en")} · {lado(TONO_TXT[s.tono].join("|"), h)}</span>
      </div>
      <p className="lg-notas">{s.card.notes}</p>
      <div className="row">
        {!hijos && s.hijos.length > 0 && <button className="on" onClick={() => abrir(s)}>{L(h, "Explorar dentro", "Explore inside")} ({s.hijos.length})</button>}
        {hijos && <button onClick={() => abrir(s)}>{L(h, "↻ Otros lugares dentro", "↻ Other places inside")}</button>}
        <button onClick={() => guardar(s, false)} disabled={guardados.has(s.id)}>{guardados.has(s.id) ? L(h, "Guardado", "Saved") : L(h, "Guardar ficha", "Save card")}</button>
        {hijos && <button onClick={() => guardar(s, true)}>{L(h, "Guardar con lo explorado", "Save with explored places")}</button>}
      </div>
      {hijos?.map((c) => <Nodo key={c.id} s={c} o={o} h={h} explorado={explorado} abrir={abrir} guardados={guardados} guardar={guardar} nivel={nivel + 1} />)}
    </div>
  );
}

function Panel({ host: h }: { host: ToolHost }) {
  const a = ajustes(h);
  const guardarAj = (p: Partial<Ajustes>) => h.setProject((pr) => ({ ...pr, ext: { ...pr.ext, lugares: { ...pr.ext?.lugares, ...p } } }));
  const [tono, setTono] = useState<Tono | "">("");
  const [clima, setClima] = useState<Clima | "">("");
  const [tipo, setTipo] = useState("");
  const [raiz, setRaiz] = useState<Sitio | null>(null);
  const [explorado, setExplorado] = useState<Map<string, Sitio[]>>(new Map());
  const [guardados, setGuardados] = useState<Set<string>>(new Set());
  const o: Opc = { genero: a.genero, epoca: a.epoca, cultura: a.cultura || undefined, en: !/^es(-|$)/i.test(h.bookLang ?? h.lang), cards: h.cards, tono: tono || undefined, clima: clima || undefined };
  const mundo = mundoDe(o.genero, o.epoca);
  const tipos = raices(o);
  const crear = () => { const s = lugarProfundo(o, tipo || tipos[Math.floor(Math.random() * tipos.length)]); setRaiz(s); setExplorado(new Map()); };
  const abrir = (s: Sitio) => setExplorado((m) => new Map(m).set(s.id, contenido(o, s)));
  const guardar = (s: Sitio, todo: boolean) => {
    const cards: Card[] = todo ? aFichas(s, explorado, o.en) : [{ ...s.card, links: [] }];
    cards.forEach((c) => h.addCard(c));
    setGuardados((g) => new Set([...g, s.id, ...(todo ? [...explorado.keys()] : [])]));
    h.notify(L(h, `${cards.length} ficha(s) de lugar creada(s)`, `${cards.length} place card(s) created`));
  };
  const culturas = a.cultura ? CULTURAS : culturasDe(a.epoca);
  return (
    <div className="panel lugares">
      <style>{CSS}</style>
      <p className="muted">{L(h, "Todo es opcional: lo que dejes en «Al azar» lo elige el generador. Cada lugar contiene otros, y cada uno se puede explorar de nuevo, sin fin.", "Everything is optional: whatever you leave on “Random” is chosen for you. Every place contains others, and each can be explored again, endlessly.")}</p>
      <div className="row">
        <label>{L(h, "Género de la historia", "Story genre")}<select value={a.genero} onChange={(e) => guardarAj({ genero: e.target.value as GeneroHistoria })}>{GENEROS.map(([id, t]) => <option key={id} value={id}>{lado(t, h)}</option>)}</select></label>
        <label>{L(h, "Época", "Era")}<select value={a.epoca} onChange={(e) => guardarAj({ epoca: e.target.value as Epoca, cultura: "" })}>{EPOCAS.map(([id, es, en]) => <option key={id} value={id}>{h.lang === "en" ? en : es}</option>)}</select></label>
        <label>{L(h, "Cultura", "Culture")}<select value={a.cultura} onChange={(e) => guardarAj({ cultura: e.target.value })}><option value="">{L(h, "Al azar", "Random")}</option>{culturas.map((c) => <option key={c.id} value={c.id}>{h.lang === "en" ? c.en : c.es}</option>)}</select></label>
      </div>
      <div className="row">
        <label>{L(h, "Tipo de lugar", "Kind of place")}<select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">{L(h, "Al azar", "Random")}</option>{tipos.map((t) => <option key={t} value={t}>{nombreTipo(t, mundo, h.lang === "en")}</option>)}</select></label>
        <label>{L(h, "Tono", "Tone")}<select value={tono} onChange={(e) => setTono(e.target.value as Tono | "")}><option value="">{L(h, "Al azar", "Random")}</option>{TONOS.map((t) => <option key={t} value={t}>{TONO_TXT[t][h.lang === "en" ? 1 : 0]}</option>)}</select></label>
        <label>{L(h, "Clima", "Weather")}<select value={clima} onChange={(e) => setClima(e.target.value as Clima | "")}><option value="">{L(h, "Al azar", "Random")}</option>{CLIMAS.map((t) => <option key={t} value={t}>{CLIMA_TXT[t][h.lang === "en" ? 1 : 0]}</option>)}</select></label>
        <button className="on" onClick={crear}>{raiz ? L(h, "↻ Otro lugar", "↻ Another place") : L(h, "Crear lugar", "Create place")}</button>
      </div>
      {raiz && <Nodo s={raiz} o={o} h={h} explorado={explorado} abrir={abrir} guardados={guardados} guardar={guardar} nivel={0} />}
    </div>
  );
}

const CSS = `.lugares .row{flex-wrap:wrap;gap:8px;align-items:flex-end;margin:8px 0}.lugares label{display:flex;flex-direction:column;font-size:12px;gap:2px}
.lg-nodo{border-left:2px solid var(--line);padding:6px 0 6px 12px;margin:10px 0}.lg-notas{white-space:pre-line;margin:6px 0}`;

export const generadorLugares: ToolPlugin = {
  id: "generador-lugares",
  name: "Generador de lugares infinitos",
  Panel,
};
