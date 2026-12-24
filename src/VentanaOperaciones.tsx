// The window of the operations on the text (EDI-14): it shows each change before the user accepts.
import { useEffect, useState } from "react";
import { t } from "./i18n";
import { DE_PARRAFOS, OPERACIONES, operar, type Alcance, type Con, type Operacion } from "./operaciones";
import type { Node, Rango } from "./tree";
import { Modal } from "./ui/Modal";

type Ambito = "seleccion" | "capitulo" | "libro";
const GRUPOS: [clave: "op.g.limpiar" | "op.g.letras", ops: Operacion[]][] = [["op.g.limpiar", OPERACIONES.slice(0, 5)], ["op.g.letras", OPERACIONES.slice(5)]];
const ver = (s: string) => s.replace(/ /g, "\u00b7").replace(/\t/g, "→") || "∅"; // a space on its own is not on the screen

export function VentanaOperaciones({ book, cap, seleccion, con, registrando, onAplicar, onClose }: { book: Node; cap?: Node; seleccion: Rango | null; con: Con; registrando: boolean; onAplicar: (op: Operacion, alcance: Alcance) => void; onClose: () => void }) {
  const [op, setOp] = useState<Operacion>(seleccion ? "mayusculas" : "comillas");
  const [ambito, setAmbito] = useState<Ambito>(seleccion ? "seleccion" : cap ? "capitulo" : "libro");
  const alcance: Alcance = ambito === "libro" ? {} : { solo: cap!.id, ...(ambito === "seleccion" ? { rango: seleccion! } : {}) };
  const [r, setR] = useState<ReturnType<typeof operar> | null>(null);
  // After the window shows that it is working: a long book takes some time.
  useEffect(() => { setR(null); const x = setTimeout(() => setR(operar(book, op, alcance, con)), 30); return () => clearTimeout(x); }, [op, ambito]); // eslint-disable-line react-hooks/exhaustive-deps
  let ultimo = "";
  return (
    <Modal label={t("op.titulo")} className="ancho" onClose={onClose}>
      <form className="dialog operaciones" onSubmit={(e) => { e.preventDefault(); onAplicar(op, alcance); }}>
        <h2>{t("op.titulo")}</h2>
        <div className="fila">
          <label className="campo">{t("op.que")}
            <select data-autofocus value={op} onChange={(e) => setOp(e.target.value as Operacion)}>
              {GRUPOS.map(([g, ops]) => <optgroup key={g} label={t(g)}>{ops.map((o) => <option key={o} value={o}>{t(`op.${o}`)}</option>)}</optgroup>)}
            </select>
          </label>
          <label className="campo">{t("se.ambito")}
            <select value={ambito} onChange={(e) => setAmbito(e.target.value as Ambito)}>
              {seleccion && <option value="seleccion">{t("se.ambito.seleccion")}</option>}{cap && <option value="capitulo">{t("se.ambito.capitulo")}</option>}<option value="libro">{t("se.ambito.libro")}</option>
            </select>
          </label>
        </div>
        <p className="muted">{t(`op.${op}.ayuda`)}</p>
        <p role="status"><strong>{!r ? t("op.calculando") : r.n ? t("op.n", { n: r.n }) : t("op.nada")}</strong>{r && r.n > r.muestras.length && <span className="muted"> {t("op.primeros", { n: r.muestras.length })}</span>}</p>
        {!!r?.n && <ul className="muestras">
          {r.muestras.map((m, i) => {
            const cabeza = m.cap !== ultimo && (ultimo = m.cap);
            return <li key={i}>{cabeza && <h3>{cabeza}</h3>}<p>{m.antes}<del>{ver(m.quita)}</del>{m.pone && <ins>{ver(m.pone)}</ins>}{m.despues}</p></li>;
          })}
        </ul>}
        {registrando && DE_PARRAFOS.includes(op) && <p className="warn">{t("op.sinRegistro")}</p>}
        <p className="muted">{t("op.version")}</p>
        <div className="row"><button type="button" onClick={onClose}>{t("d.cancel")}</button><button className="on" disabled={!r?.n}>{t("op.aplicar")}</button></div>
      </form>
    </Modal>
  );
}
