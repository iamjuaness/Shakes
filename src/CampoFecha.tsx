// A date of the world of the book: only the year, the year and the month, or the full day with its hour (CRO-01).
import { useEffect, useState } from "react";
import { diasDe, mesesDe, nombreMes, type Calendario, type FechaMundo } from "./fecha";
import { getLang, t } from "./i18n";

// `nombre` says what the date is of, for a screen reader. Without a year there is no date.
export function CampoFecha({ valor, onChange, calendario, nombre }: { valor?: FechaMundo; onChange: (f: FechaMundo | undefined) => void; calendario?: Calendario; nombre: string }) {
  const año = valor ? String(valor.año) : "", [texto, setTexto] = useState(año);
  useEffect(() => { setTexto(año); }, [año]);
  const numero = /^-?\d{1,6}$/.test(texto.trim()) ? Number(texto) : undefined;
  const { mes, dia, hora } = valor ?? {};
  const poner = (x: Partial<FechaMundo>) => {
    if (!valor) return;
    const f = { ...valor, ...x };
    if (!f.mes) delete f.mes;
    if (!f.mes || !f.dia) delete f.dia; else f.dia = Math.min(f.dia, diasDe(f.año, f.mes, calendario));
    if (!f.hora) delete f.hora;
    onChange(f);
  };
  // To write another year, the user first deletes this one: the month and the day must not go away in the middle of it.
  const dejar = () => { if (!texto.trim()) onChange(undefined); else if (numero === undefined) setTexto(año); };
  return (
    <span className="fecha" role="group" aria-label={nombre}>
      <input className="año" inputMode="numeric" aria-label={t("fec.año")} placeholder={t("fec.año")} value={texto}
        onChange={(e) => { setTexto(e.target.value); const s = e.target.value.trim(); if (/^-?\d{1,6}$/.test(s)) onChange({ ...valor, año: Number(s) }); }} onBlur={dejar} />
      <select aria-label={t("fec.mes")} disabled={!valor} value={mes ?? ""} onChange={(e) => poner({ mes: Number(e.target.value) || undefined })}>
        <option value="">{t("fec.mes")}</option>
        {Array.from({ length: Math.max(mesesDe(calendario), mes ?? 0) }, (_, i) => <option key={i} value={i + 1}>{i < mesesDe(calendario) ? nombreMes(i + 1, getLang(), calendario) : i + 1}</option>)}
      </select>
      <select aria-label={t("fec.dia")} disabled={!mes} value={dia ?? ""} onChange={(e) => poner({ dia: Number(e.target.value) || undefined })}>
        <option value="">{t("fec.dia")}</option>
        {mes && Array.from({ length: Math.max(diasDe(valor!.año, mes, calendario), dia ?? 0) }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
      </select>
      <input type="time" aria-label={t("fec.hora")} disabled={!dia} value={hora ?? ""} onChange={(e) => poner({ hora: e.target.value })} />
    </span>
  );
}
