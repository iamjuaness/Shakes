import { useEffect, useState } from "react";
import { Modal } from "./ui/Modal";
import { t } from "./i18n";

// Diálogos propios (sustituyen a prompt/confirm del navegador). Uso: await ask(...), await confirmAsk(...), await choose(...).
// `largo`: more than one line. Enter makes a new line, and Ctrl+Enter accepts (EDI-07).
// `borra`: the text of a button that deletes for good. That button is red and does not get the focus, so Enter does not delete.
// `campos`: a small form. Its answer is the value of each field, or "quitar". `lineas`: a list to read. A line that goes to a place is a button, and its
// number is the answer (MAQ-11).
export interface Campo { id: string; nombre: string; valor: string; ayuda?: string; opciones?: [valor: string, nombre: string][] }
export interface Linea { texto: string; grave: boolean; ir: boolean }
interface Req { msg: string; campos?: Campo[]; quitar?: string; lineas?: Linea[]; def?: string; options?: string[]; input?: boolean; largo?: boolean; borra?: string; solo?: boolean; res: (v: any) => void }
let push: (r: Req) => void = () => {};

export const ask = (msg: string, def = "", { largo = false } = {}) => new Promise<string | null>((res) => push({ msg, def, input: true, largo, res }));
export const confirmAsk = (msg: string, borra?: string) => new Promise<boolean>((res) => push({ msg, borra, res: (v) => res(!!v) }));
export const avisar = (msg: string) => new Promise<void>((res) => push({ msg, solo: true, res: () => res() })); // something to read, with one button
export const formulario = (msg: string, campos: Campo[], quitar?: string) => new Promise<Record<string, string> | "quitar" | null>((res) => push({ msg, campos, quitar, res }));
export const revisarLineas = (msg: string, lineas: Linea[], solo = false) => new Promise<number | boolean>((res) => push({ msg, lineas, solo, res: (v) => res(solo && v === true ? false : v) }));
export const choose = (msg: string, options: string[]) => new Promise<number | null>((res) => push({ msg, options, res }));

export function Lineas({ lineas, onIr }: { lineas: Linea[]; onIr: (i: number) => void }) {
  const cara = (x: Linea) => <span><b className={x.grave ? "grave" : undefined}>{t(x.grave ? "ctl.error" : "ctl.aviso")}</b> {x.texto}</span>;
  return <ul className="lineas">{lineas.map((x, i) => <li key={i}>{x.ir ? <button type="button" className="link" title={t("ctl.ir")} onClick={() => onIr(i)}>{cara(x)}</button> : cara(x)}</li>)}</ul>;
}

function Dialogo({ req, onClose }: { req: Req; onClose: (v: any) => void }) {
  const [val, setVal] = useState(req.def ?? "");
  const [vals, setVals] = useState(() => Object.fromEntries((req.campos ?? []).map((c) => [c.id, c.valor])));
  const cancel = req.input || req.options || req.campos ? null : false;
  return (
    <Modal label={req.msg} onClose={() => onClose(cancel)}>
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); onClose(req.input ? val : req.campos ? vals : true); }}>
        <p>{req.msg}</p>
        {req.input && req.largo && <><textarea data-autofocus rows={5} aria-label={req.msg} aria-describedby="dlg-largo" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onClose(val); } }} /><small id="dlg-largo" className="muted">{t("d.largo")}</small></>}
        {req.input && !req.largo && <input data-autofocus type="text" aria-label={req.msg} value={val} onChange={(e) => setVal(e.target.value)} />}
        {req.campos?.map((c, i) => (
          <label key={c.id} className="campo">{c.nombre}
            {c.opciones ? <select value={vals[c.id]} onChange={(e) => setVals({ ...vals, [c.id]: e.target.value })}>{c.opciones.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
              : <input type="text" data-autofocus={!i || undefined} value={vals[c.id]} aria-describedby={c.ayuda ? `dlg-${c.id}` : undefined} onChange={(e) => setVals({ ...vals, [c.id]: e.target.value })} />}
            {c.ayuda && <small id={`dlg-${c.id}`}>{c.ayuda}</small>}
          </label>
        ))}
        {req.lineas && <Lineas lineas={req.lineas} onIr={onClose} />}
        {req.options && (
          <div className="options">
            {req.options.map((o, i) => <button key={o} type="button" data-autofocus={i === 0 || undefined} onClick={() => onClose(i)}>{o}</button>)}
          </div>
        )}
        <div className="row">
          {req.quitar && <button type="button" className="danger" onClick={() => onClose("quitar")}>{req.quitar}</button>}
          {!req.solo && <button type="button" data-autofocus={req.borra ? true : undefined} onClick={() => onClose(cancel)}>{t("d.cancel")}</button>}
          {!req.options && <button className={req.borra ? "danger on" : "on"} data-autofocus={!req.input && !req.borra && !req.campos ? true : undefined}>{req.borra ?? t("d.ok")}</button>}
        </div>
      </form>
    </Modal>
  );
}

// One dialog at a time. The next ones wait, so that each question gets an answer.
export function DialogHost() {
  const [cola, setCola] = useState<{ n: number; req: Req }[]>([]);
  useEffect(() => {
    let n = 0;
    push = (req) => setCola((c) => [...c, { n: n++, req }]);
    return () => { push = () => {}; };
  }, []);
  const uno = cola[0];
  return uno ? <Dialogo key={uno.n} req={uno.req} onClose={(v) => { setCola((c) => c.filter((x) => x !== uno)); uno.req.res(v); }} /> : null;
}
