// Generador de personajes infinitos: pedido opcional, campos bloqueables y grupos con relaciones.
import { useState } from "react";
import type { Card } from "../../../src/tree";
import type { ToolHost, ToolPlugin } from "../types";
import { CULTURAS, EPOCAS, culturasDe, type Epoca, type Genero } from "../_comun/nombres";
import { GENEROS, ROLES, type GeneroHistoria, type Rol } from "../taller-creativo/datos";
import type { Ctx } from "../taller-creativo/crear";
import { crearGrupo, generar, type Grupo, type Pedido } from "./personajes";

interface Ajustes { genero: GeneroHistoria; epoca: Epoca; cultura: string }
const DEF: Ajustes = { genero: "realista", epoca: "actual", cultura: "" };
const L = (h: ToolHost, es: string, en: string) => (h.lang === "en" ? en : es);
const lado = (s: string, h: ToolHost) => s.split("|")[h.lang === "en" ? 1 : 0];
const ajustes = (h: ToolHost): Ajustes => ({ ...DEF, ...h.project.ext?.taller, ...h.project.ext?.personajes });
const ctx = (h: ToolHost): Ctx => { const a = ajustes(h); return { genero: a.genero, epoca: a.epoca, cultura: a.cultura || undefined, en: !/^es(-|$)/i.test(h.bookLang ?? h.lang), cards: h.cards, premisa: h.project.ext?.borrador?.premisa?.trim() || undefined }; };

type Campo = "name" | "age" | "job" | "origin" | "virtues" | "flaw" | "backstory" | "lie" | "arc" | "trait" | "notes";
const CAMPOS: [Campo, string, string][] = [["name", "Nombre", "Name"], ["age", "Edad", "Age"], ["job", "Oficio", "Occupation"], ["origin", "Origen", "Origin"], ["virtues", "Virtudes", "Virtues"], ["flaw", "Defecto", "Flaw"], ["backstory", "Herida", "Wound"], ["lie", "Mentira", "Lie"], ["arc", "Arco", "Arc"], ["trait", "Manía", "Quirk"], ["notes", "Quiere, teme, secreto…", "Wants, fears, secret…"]];

function Panel({ host: h }: { host: ToolHost }) {
  const a = ajustes(h);
  const guardarAj = (p: Partial<Ajustes>) => h.setProject((pr) => ({ ...pr, ext: { ...pr.ext, personajes: { ...pr.ext?.personajes, ...p } } }));
  const [p, setP] = useState<{ rol: Rol | ""; sexo: Genero; min: string; max: string; oficio: string; nombre: string }>({ rol: "", sexo: "x", min: "", max: "", oficio: "", nombre: "" });
  const [card, setCard] = useState<Card | null>(null);
  const [bloq, setBloq] = useState<Set<Campo>>(new Set());
  const [grupo, setGrupo] = useState<Card[]>([]);
  const [tam, setTam] = useState(4);
  const pedido = (): Pedido => ({ rol: p.rol || undefined, sexo: p.sexo, edadMin: p.min ? Number(p.min) : undefined, edadMax: p.max ? Number(p.max) : undefined, oficio: p.oficio, nombre: p.nombre });
  const nuevo = () => {
    const n = generar(ctx(h), pedido()).card;
    const previo = card; // lo bloqueado se queda
    setCard(previo ? { ...n, ...Object.fromEntries([...bloq].filter((k) => previo[k] !== undefined).map((k) => [k, previo[k]])) } : n);
  };
  const guardar = (cs: Card[], abrir = false) => { cs.forEach((c) => h.addCard(c)); h.notify(L(h, `${cs.length} ficha(s) de personaje creada(s)`, `${cs.length} character card(s) created`)); if (abrir && cs[0]) h.openCard(cs[0].id); };
  const culturas = a.cultura ? CULTURAS : culturasDe(a.epoca);
  const num = (k: "min" | "max", es: string, en: string) => <label>{L(h, es, en)}<input type="number" min={0} max={120} style={{ width: 70 }} value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></label>;
  return (
    <div className="panel personajes">
      <style>{CSS}</style>
      <p className="muted">{L(h, "Todo es opcional: lo que dejes vacío lo decide el azar. Marca 🔒 un campo para conservarlo al sortear de nuevo.", "Everything is optional: whatever you leave empty is chosen at random. Tick 🔒 on a field to keep it when you roll again.")}</p>
      <div className="row">
        <label>{L(h, "Género de la historia", "Story genre")}<select value={a.genero} onChange={(e) => guardarAj({ genero: e.target.value as GeneroHistoria })}>{GENEROS.map(([id, t]) => <option key={id} value={id}>{lado(t, h)}</option>)}</select></label>
        <label>{L(h, "Época", "Era")}<select value={a.epoca} onChange={(e) => guardarAj({ epoca: e.target.value as Epoca, cultura: "" })}>{EPOCAS.map(([id, es, en]) => <option key={id} value={id}>{h.lang === "en" ? en : es}</option>)}</select></label>
        <label>{L(h, "Cultura", "Culture")}<select value={a.cultura} onChange={(e) => guardarAj({ cultura: e.target.value })}><option value="">{L(h, "Al azar", "Random")}</option>{culturas.map((c) => <option key={c.id} value={c.id}>{h.lang === "en" ? c.en : c.es}</option>)}</select></label>
      </div>
      <div className="row">
        <label>{L(h, "Papel", "Role")}<select value={p.rol} onChange={(e) => setP({ ...p, rol: e.target.value as Rol | "" })}><option value="">{L(h, "Al azar", "Random")}</option>{ROLES.map(([id, t]) => <option key={id} value={id}>{lado(t, h)}</option>)}</select></label>
        <label>{L(h, "Género", "Gender")}<select value={p.sexo} onChange={(e) => setP({ ...p, sexo: e.target.value as Genero })}><option value="x">{L(h, "Al azar", "Random")}</option><option value="f">{L(h, "Mujer", "Woman")}</option><option value="m">{L(h, "Hombre", "Man")}</option></select></label>
        {num("min", "Edad mínima", "Min age")}{num("max", "Edad máxima", "Max age")}
        <label>{L(h, "Oficio", "Occupation")}<input placeholder={L(h, "Al azar", "Random")} value={p.oficio} onChange={(e) => setP({ ...p, oficio: e.target.value })} /></label>
        <label>{L(h, "Nombre", "Name")}<input placeholder={L(h, "Al azar", "Random")} value={p.nombre} onChange={(e) => setP({ ...p, nombre: e.target.value })} /></label>
        <button className="on" onClick={nuevo}>{card ? L(h, "↻ Otro", "↻ Another") : L(h, "Crear personaje", "Create character")}</button>
      </div>
      {card && <div className="pg-ficha">
        {CAMPOS.filter(([k]) => card[k]).map(([k, es, en]) => (
          <div key={k} className="pg-fila">
            <label className="pg-lock" title={L(h, "Conservar al sortear", "Keep when rolling")}><input type="checkbox" checked={bloq.has(k)} onChange={() => setBloq((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; })} />🔒</label>
            <span className="pg-k">{L(h, es, en)}</span><span className="pg-v">{card[k]}</span>
          </div>
        ))}
        <div className="row"><button className="on" onClick={() => { guardar([card]); setCard(null); }}>{L(h, "Guardar ficha", "Save card")}</button><button onClick={() => { guardar([card], true); setCard(null); }}>{L(h, "Guardar y abrir", "Save and open")}</button></div>
      </div>}
      <h4>{L(h, "Grupos con relaciones", "Groups with relationships")}</h4>
      <div className="row">
        <label>{L(h, "Personas", "People")}<input type="number" min={2} max={8} style={{ width: 70 }} value={tam} onChange={(e) => setTam(Number(e.target.value) || 2)} /></label>
        {([["familia", "Familia", "Family"], ["pareja", "Pareja", "Couple"], ["banda", "Banda", "Crew"]] as [Grupo, string, string][]).map(([t, es, en]) => <button key={t} onClick={() => setGrupo(crearGrupo(ctx(h), t, tam, pedido()))}>{L(h, es, en)}</button>)}
      </div>
      {grupo.length > 0 && <>
        <ul className="pg-grupo">{grupo.map((c) => <li key={c.id}><b>{c.name}</b> ({c.age}) — {c.job}<br /><span className="muted">{(c.links ?? []).map((l) => `${l.label} ${grupo.find((x) => x.id === l.to)?.alias ?? grupo.find((x) => x.id === l.to)?.name}`).join(" · ")}</span></li>)}</ul>
        <div className="row"><button className="on" onClick={() => { guardar(grupo); setGrupo([]); }}>{L(h, "Guardar todos", "Save all")}</button></div>
      </>}
    </div>
  );
}

const CSS = `.personajes .row{flex-wrap:wrap;gap:8px;align-items:flex-end;margin:8px 0}.personajes label{display:flex;flex-direction:column;font-size:12px;gap:2px}
.pg-ficha{border:1px solid var(--line);border-radius:var(--radius);padding:10px 14px;margin:12px 0}.pg-fila{display:grid;grid-template-columns:44px 130px 1fr;gap:6px;padding:3px 0;border-bottom:1px solid var(--line)}
.pg-lock{flex-direction:row!important;align-items:center;gap:2px!important}.pg-k{color:var(--muted);font-size:12px}.pg-v{white-space:pre-line}.pg-grupo{padding-left:18px}.pg-grupo li{margin:6px 0}`;

export const generadorPersonajes: ToolPlugin = { id: "generador-personajes", name: "Generador de personajes infinitos", Panel };
