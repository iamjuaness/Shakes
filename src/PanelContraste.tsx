// «Plan y texto» (NAR-01): each scene with what its plan says, what its text says, and where the two do not agree. The Worker reads the text.
import { useDeferredValue, useMemo, useState } from "react";
import { beatsSinEscena, contrastar, desvio, type AvisoPlan, type Medida } from "./contraste";
import { tramasDe, type Fila, type Lugar } from "./escaleta";
import { leerEsqueleto } from "./esqueleto";
import { t } from "./i18n";
import { leerDecisiones } from "./menciones";
import type { Trama } from "./relato";
import type { Card, Node, Project } from "./tree";
import { Icon } from "./ui/Icon";
import { useAnalisis } from "./useAnalisis";
import { Failure, Progress } from "./ui/States";

export function Contraste({ ls, tramas: suyas, cards, book, ext, lang, onAbrir }: { ls: Lugar[]; tramas: Trama[]; cards: Card[]; book: Node; ext: Project["ext"]; lang: string; onAbrir: (id: string) => void }) {
  const [solo, setSolo] = useState(true), libro = useDeferredValue(book), decisiones = leerDecisiones(ext);
  // The beats of the page «Estructura» count like the ones of a plot.
  const tramas = useMemo(() => [...suyas, { id: "estructura", nombre: t("tab.estructura"), abierta: true, beats: leerEsqueleto(ext).beats.map((b) => ({ id: b.id, texto: [b.nombre, b.texto].filter((x) => x.trim()).join(": "), escenaId: b.escenaId })) }], [suyas, ext?.estructura]); // eslint-disable-line react-hooks/exhaustive-deps
  const de = useMemo(() => tramasDe(ls, tramas), [ls, tramas]);
  const pedido = useMemo(() => ({ lang, decisiones, cards: cards.map(({ imagen: _, ...c }) => c) }), [lang, cards, decisiones]);
  const analisis = useAnalisis<Medida[], never>("plan", libro, pedido);
  const nombres = new Map(cards.map((c) => [c.id, c.name])), gente = useMemo(() => new Set(cards.filter((c) => c.type === "character").map((c) => c.id)), [cards]);
  const lista = (ids: string[]) => ids.map((id) => nombres.get(id) ?? t("esc.huerfana")).join(", ");
  // The goal of a chapter with more than one scene is on its first row.
  const delCapitulo = (l: Lugar, f: Fila): AvisoPlan[] => { const n = l.filas.reduce((s, x) => s + x.palabras, 0), pct = !f.sola && !f.indice && n ? desvio(n, l.cap.goal) : 0; return pct ? [{ tipo: "metaCap", pct }] : []; };
  const filas = ls.flatMap((l) => l.filas.map((f) => ({ l, f, m: analisis.caps.get(l.cap.id)?.find((x) => x.id === f.id) }))).map((x) => ({ ...x, avisos: x.m ? [...contrastar(x.f, x.m, gente, de.get(x.f.id) ?? []), ...delCapitulo(x.l, x.f)] : [] }));
  const sueltos = beatsSinEscena(ls, tramas), con = filas.filter((x) => x.avisos.length), vistas = solo ? con : filas;
  const decir = (a: AvisoPlan) => ("pct" in a ? (a.tipo === "metaCap" ? t("pyt.capitulo") : "") + t(a.pct > 0 ? "pyt.sobre" : "pyt.bajo", { n: Math.abs(a.pct) }) : a.tipo === "beat" ? t("pyt.beat", { t: a.trama, b: a.texto || "—" }) : t(`pyt.${a.tipo}`, { n: lista(a.ids) }));
  const plan = (f: Fila) => {
    const { pov, lugar, presentes = [] } = f.datos, personas = presentes.filter((id) => gente.has(id));
    return [pov && `${t("esc.pov")}: ${lista([pov])}`, lugar && `${t("esc.lugar")}: ${lista([lugar])}`, personas.length > 0 && `${t("esc.presentes")}: ${lista(personas)}`, f.meta && `${t("esl.c.meta")}: ${f.meta}`, ...(de.get(f.id) ?? []).map((e) => `${e.trama.nombre}${e.beats.some((b) => b.texto) ? ": " + e.beats.map((b) => b.texto).filter(Boolean).join("; ") : ""}`)].filter((x): x is string => !!x);
  };
  const texto = (m: Medida) => [t("words.n", { n: m.palabras }), m.nombrados.length > 0 && `${t("pyt.nombra")}: ${lista(m.nombrados)}`, m.persona && t(`pyt.${m.persona}`)].filter((x): x is string => !!x);
  return (
    <div className="contraste">
      <div className="row">
        <label className="check"><input type="checkbox" checked={solo} onChange={(e) => setSolo(e.target.checked)} />{t("pyt.solo")}</label>
        <span className="muted" role="status">{analisis.listo && t("pyt.n", { n: con.length, t: filas.length })}</span>
      </div>
      <p className="muted">{t("pyt.ayuda")}</p>
      {!analisis.listo && <Progress text={t("ed.analizando", { n: analisis.hechos, de: analisis.total })} value={analisis.hechos} max={analisis.total} />}
      {analisis.error && <Failure text={t("ed.fallo", { e: analisis.error })} onRetry={analisis.reintentar} />}
      {sueltos.length > 0 && <details className="preg"><summary>{t("pyt.sueltos", { n: sueltos.length })}</summary><ul>{sueltos.map(({ trama, beat }) => <li key={beat.id}><b>{trama.nombre}</b> · {beat.texto || "—"}</li>)}</ul></details>}
      {analisis.listo && !vistas.length && !analisis.error && <p className="ok">{t("pyt.bien")}</p>}
      {vistas.length > 0 && (
        <div className="tabla"><table>
          <thead><tr><th scope="col">{t("his.escena")}</th><th scope="col">{t("pyt.plan")}</th><th scope="col">{t("pyt.texto")}</th><th scope="col">{t("pyt.avisos")}</th></tr></thead>
          <tbody>{vistas.map(({ l, f, m, avisos }) => (
            <tr key={f.id}>
              <th scope="row"><button className="linklike" onClick={() => onAbrir(f.id)}>{f.nombre}</button>{!f.sola && <small className="muted">{l.cap.title}</small>}</th>
              <td>{plan(f).map((x, i) => <div key={i}>{x}</div>)}</td>
              <td>{m && texto(m).map((x, i) => <div key={i}>{x}</div>)}</td>
              <td>{avisos.map((a, i) => <div key={i} className="aviso"><Icon name="warning" />{decir(a)}</div>)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}
