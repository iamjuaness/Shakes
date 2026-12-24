import { useEffect, useState } from "react";
import { Modal } from "./ui/Modal";
import { t } from "./i18n";

// Diálogos propios (sustituyen a prompt/confirm del navegador). Uso: await ask(...), await confirmAsk(...), await choose(...).
// `borra`: the text of a button that deletes for good. That button is red and does not get the focus, so Enter does not delete.
interface Req { msg: string; def?: string; options?: string[]; input?: boolean; borra?: string; solo?: boolean; res: (v: any) => void }
let push: (r: Req) => void = () => {};

export const ask = (msg: string, def = "") => new Promise<string | null>((res) => push({ msg, def, input: true, res }));
export const confirmAsk = (msg: string, borra?: string) => new Promise<boolean>((res) => push({ msg, borra, res: (v) => res(!!v) }));
export const avisar = (msg: string) => new Promise<void>((res) => push({ msg, solo: true, res: () => res() })); // something to read, with one button
export const choose = (msg: string, options: string[]) => new Promise<number | null>((res) => push({ msg, options, res }));

function Dialogo({ req, onClose }: { req: Req; onClose: (v: any) => void }) {
  const [val, setVal] = useState(req.def ?? "");
  const cancel = req.input || req.options ? null : false;
  return (
    <Modal label={req.msg} onClose={() => onClose(cancel)}>
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); onClose(req.input ? val : true); }}>
        <p>{req.msg}</p>
        {req.input && <input data-autofocus type="text" aria-label={req.msg} value={val} onChange={(e) => setVal(e.target.value)} />}
        {req.options && (
          <div className="options">
            {req.options.map((o, i) => <button key={o} type="button" data-autofocus={i === 0 || undefined} onClick={() => onClose(i)}>{o}</button>)}
          </div>
        )}
        <div className="row">
          {!req.solo && <button type="button" data-autofocus={req.borra ? true : undefined} onClick={() => onClose(cancel)}>{t("d.cancel")}</button>}
          {!req.options && <button className={req.borra ? "danger on" : "on"} data-autofocus={!req.input && !req.borra ? true : undefined}>{req.borra ?? t("d.ok")}</button>}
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
