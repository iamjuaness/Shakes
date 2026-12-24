// The parts of the page «Maquetar» for the masters and the sections (MAQ-03), the labels (MAQ-04) and the proposals for the index (MAQ-10).
import { useState } from "react";
import { t } from "./i18n";
import type { Propuesta } from "./indice";
import { maestraDe, type Ajustes, type Banda, type Maestra, type Seccion } from "./maqueta/ajustes";
import { ROTULOS, rotulos } from "./maqueta/preliminares";
import type { Node } from "./tree";
import { Modal } from "./ui/Modal";

interface Props { a: Ajustes; set: (p: Partial<Ajustes>) => void }
const con = <T,>(lista: T[], i: number, x: Partial<T>) => lista.map((y, k) => (k === i ? { ...y, ...x } : y));
const sin = <T,>(lista: T[], i: number) => lista.filter((_, k) => k !== i);

function UnaMaestra({ m, set, quitar }: { m: Maestra; set: (p: Partial<Maestra>) => void; quitar: () => void }) {
  const banda = (lado: "izq" | "der", donde: "cabeza" | "pie") => (
    <div className="mq-banda" role="group" aria-label={`${t(`ms.${lado}`)}: ${t(`ms.${donde}`)}`}>
      <span>{t(`ms.${donde}`)}</span>
      {m[lado][donde].map((x, i) => <input key={i} type="text" value={x} aria-label={t(`ms.p${i as 0 | 1 | 2}`)} title={t(`ms.p${i as 0 | 1 | 2}`)}
        onChange={(e) => set({ [lado]: { ...m[lado], [donde]: m[lado][donde].map((y, k) => (k === i ? e.target.value : y)) as Banda } })} />)}
    </div>
  );
  return (
    <details className="mq-caja"><summary>{m.nombre || t("ms.sinNombre")}</summary><div>
      <label>{t("ms.nombre")}<input type="text" value={m.nombre} onChange={(e) => set({ nombre: e.target.value })} /></label>
      {(["izq", "der"] as const).map((lado) => <fieldset key={lado}><legend>{t(`ms.${lado}`)}</legend>{banda(lado, "cabeza")}{banda(lado, "pie")}</fieldset>)}
      <label>{t("ms.columnas")}<select value={m.columnas ?? 1} onChange={(e) => set({ columnas: Number(e.target.value) as 1 | 2 })}><option value={1}>1</option><option value={2}>2</option></select></label>
      <label className="check"><input type="checkbox" checked={!!m.margenes} onChange={(e) => set({ margenes: e.target.checked ? { sup: 19, inf: 19, int: 19, ext: 15 } : undefined })} />{t("ms.margenes")}</label>
      {m.margenes && (["sup", "inf", "int", "ext"] as const).map((k) => <label key={k}>{t(`mq.${k}`)}<input type="number" min={5} max={60} step={0.5} value={m.margenes![k]}
        onChange={(e) => set({ margenes: { ...m.margenes!, [k]: Number(e.target.value) } })} onBlur={() => set({ margenes: { ...m.margenes!, [k]: Math.min(60, Math.max(5, m.margenes![k] || 5)) } })} /></label>)}
      <button type="button" className="danger" onClick={quitar}>{t("ms.quitar")}</button>
    </div></details>
  );
}

// A section goes from a part or a chapter to the next section.
function UnaSeccion({ s, a, sitios, set, quitar }: { s: Seccion; a: Ajustes; sitios: { id: string; nombre: string }[]; set: (p: Partial<Seccion>) => void; quitar: () => void }) {
  const sitio = sitios.find((x) => x.id === s.desde)?.nombre;
  return (
    <details className="mq-caja"><summary>{sitio ?? t("ms.perdida")}</summary><div>
      <label>{t("ms.desde")}<select value={sitio === undefined ? "" : s.desde} onChange={(e) => set({ desde: e.target.value })}>{sitio === undefined && <option value="">{t("ms.perdida")}</option>}{sitios.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
      <label>{t("ms.maestra")}<select value={a.maestras.some((m) => m.id === s.maestra) ? s.maestra : ""} onChange={(e) => set({ maestra: e.target.value })}><option value="">{t("ms.libro")}</option>{a.maestras.map((m) => <option key={m.id} value={m.id}>{m.nombre || t("ms.sinNombre")}</option>)}</select></label>
      <label>{t("ms.folio")}<select value={s.folio ?? "arabigo"} onChange={(e) => set({ folio: e.target.value as Seccion["folio"] })}>{(["arabigo", "romano", "sin"] as const).map((x) => <option key={x} value={x}>{t(`ms.f.${x}`)}</option>)}</select></label>
      <label className="check"><input type="checkbox" checked={!!s.reinicia} onChange={(e) => set({ reinicia: e.target.checked })} />{t("ms.reinicia")}</label>
      <label>{t("ms.abre")}<select value={s.abre ?? "siguiente"} onChange={(e) => set({ abre: e.target.value as Seccion["abre"] })}>{(["siguiente", "impar", "par"] as const).map((x) => <option key={x} value={x}>{t(`ms.a.${x}`)}</option>)}</select></label>
      <button type="button" className="danger" onClick={quitar}>{t("ms.quitar")}</button>
    </div></details>
  );
}

const sitiosDe = (n: Node, hondo = 0): { id: string; nombre: string }[] => n.children.flatMap((c) => (c.kind === "scene" ? [] : [{ id: c.id, nombre: "\u2003".repeat(hondo) + (c.title.trim() || "—") }, ...sitiosDe(c, hondo + 1)]));
export function Maestras({ a, set, obra }: Props & { obra: Node }) {
  const sitios = sitiosDe(obra), libre = sitios.find((x) => !a.secciones.some((s) => s.desde === x.id));
  return (
    <>
      <p className="muted">{t("ms.ayuda")}</p>
      {a.maestras.map((m, i) => <UnaMaestra key={m.id} m={m} set={(x) => set({ maestras: con(a.maestras, i, x) })} quitar={() => set({ maestras: sin(a.maestras, i) })} />)}
      <button type="button" onClick={() => set({ maestras: [...a.maestras, { ...maestraDe(a), id: crypto.randomUUID(), nombre: t("ms.nueva.n", { n: a.maestras.length + 1 }) }] })}>{t("ms.nueva")}</button>
      <h3>{t("ms.secciones")}</h3>
      {!a.secciones.length && <p className="muted">{t("ms.sinSecciones")}</p>}
      {a.secciones.map((s, i) => <UnaSeccion key={i} s={s} a={a} sitios={sitios} set={(x) => set({ secciones: con(a.secciones, i, x) })} quitar={() => set({ secciones: sin(a.secciones, i) })} />)}
      <button type="button" disabled={!libre} onClick={() => set({ secciones: [...a.secciones, { desde: libre!.id, maestra: a.maestras[0]?.id ?? "" }] })}>{t("ms.nuevaSeccion")}</button>
    </>
  );
}

// The words that the app writes in the book. An empty field uses the one of the language.
export function Rotulos({ a, set, lang }: Props & { lang: string }) {
  const suyos = rotulos(lang);
  return (
    <details className="mq-caja"><summary>{t("rt.titulo")}</summary><div>
      <p className="muted">{t("rt.ayuda")}</p>
      {ROTULOS.map((k) => <input key={k} type="text" aria-label={suyos[k]} placeholder={suyos[k]} value={a.rotulos[k] ?? ""} onChange={(e) => { const { [k]: _, ...otros } = a.rotulos; set({ rotulos: e.target.value ? { ...otros, [k]: e.target.value } : otros }); }} />)}
    </div></details>
  );
}

export function ProponerIndice({ lista, onAceptar, onClose }: { lista: Propuesta[]; onAceptar: (ps: Propuesta[]) => void; onClose: () => void }) {
  const [si, setSi] = useState<string[]>([]);
  return (
    <Modal label={t("idx.proponer")} onClose={onClose}>
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); onAceptar(lista.filter((x) => si.includes(x.entrada))); }}>
        <p>{t(lista.length ? "idx.proponer.ayuda" : "idx.nada")}</p>
        <div className="options">{lista.map((x, i) => <label key={x.entrada} className="check"><input type="checkbox" data-autofocus={!i || undefined} checked={si.includes(x.entrada)} onChange={(e) => setSi(e.target.checked ? [...si, x.entrada] : si.filter((y) => y !== x.entrada))} />{x.entrada} <span className="muted">{t("idx.veces", { n: x.n })}</span></label>)}</div>
        <div className="row"><button type="button" onClick={onClose}>{t("d.cancel")}</button>{lista.length > 0 && <button className="on" disabled={!si.length}>{t("idx.marcar", { n: si.length })}</button>}</div>
      </form>
    </Modal>
  );
}
