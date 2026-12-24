import { useRef, useState } from "react";
import { GRAVEDADES, PASADAS, REGLAS, alternar, anadirGrafia, ignorar, pasar, type Editorial, type Gravedad, type HallazgoEd, type Pasada } from "./pasadas";
import { conTexto, scenes, type Node } from "./tree";
import { getLang, t } from "./i18n";
import { Icon } from "./ui/Icon";

const MAX = 100;

// Revisión por pasadas. Solo analiza cuando se pide, capítulo a capítulo, para no frenar la escritura.
export function EditorialPanel({ obra, actual, lang, cfg, onCfg, onOpen }: { obra: Node; actual?: Node; lang: string; cfg: Editorial; onCfg: (f: (e: Editorial) => Editorial) => void; onOpen: (id: string) => void }) {
  const [pasada, setPasada] = useState<Pasada>("estructura");
  const [solo, setSolo] = useState(false);
  const [lista, setLista] = useState<HallazgoEd[] | null>(null);
  const [avance, setAvance] = useState<string | null>(null);
  const [de, setDe] = useState(""), [a, setA] = useState("");
  const turno = useRef(0); // cancela el análisis anterior si se pide otro
  const parar = () => { turno.current++; setAvance(null); };
  const en = getLang() === "en";
  const capitulos = scenes(obra).map((s) => s.scene);
  const titulos = new Map(capitulos.map((c) => [c.id, c.title]));
  const puede = !!actual && conTexto(actual.kind);

  async function analizar() {
    const mio = ++turno.current;
    const caps = solo && puede ? [actual!] : capitulos;
    const out: HallazgoEd[] = [];
    if (pasada === "estructura") out.push(...pasar(obra, pasada, cfg, { lang, en, capitulos: caps }));
    else for (let i = 0; i < caps.length; i++) {
      setAvance(`${i + 1}/${caps.length}`);
      await new Promise((r) => setTimeout(r));
      if (mio !== turno.current) return;
      out.push(...pasar(obra, pasada, cfg, { lang, en, capitulos: [caps[i]] }));
    }
    setAvance(null);
    setLista(out);
  }
  const deRegla = new Map(REGLAS.map((r) => [r.id, r]));
  const gravedad = (id: string) => cfg.gravedad[id] ?? deRegla.get(id)!.gravedad;
  const visibles = (lista ?? []).filter((h) => !cfg.apagadas.includes(h.regla) && !cfg.ignorados.includes(h.clave)).sort((x, y) => GRAVEDADES.indexOf(gravedad(x.regla)) - GRAVEDADES.indexOf(gravedad(y.regla)));

  return (
    <section aria-label={t("ed.titulo")}>
      <h2>{t("ed.titulo")}</h2>
      <p className="muted">{t("ed.ayuda")}</p>
      <div className="row">
        <label>{t("ed.pasada")} <select value={pasada} onChange={(e) => { parar(); setLista(null); setPasada(e.target.value as Pasada); }}>
          {PASADAS.map((p, i) => <option key={p} value={p}>{`${i + 1}. ${t(`ed.p.${p}`)}`}</option>)}
        </select></label>
        {puede && <label className="check"><input type="checkbox" checked={solo} onChange={(e) => setSolo(e.target.checked)} />{t("ed.solo", { t: actual!.title })}</label>}
        <button className="on" onClick={() => void analizar()}>{t("ed.analizar")}</button>
        {avance && <><span role="status" className="muted">{avance}</span><button onClick={parar}>{t("ed.cancelar")}</button></>}
      </div>
      <details>
        <summary>{t("ed.reglas")}</summary>
        <ul className="ed-reglas">{REGLAS.filter((r) => r.pasada === pasada).map((r) => (
          <li key={r.id}>
            <label className="check"><input type="checkbox" checked={!cfg.apagadas.includes(r.id)} onChange={() => onCfg((e) => alternar(e, r.id))} />{en ? r.en : r.es}</label>
            <span className="muted">{r.id} v{r.version}</span>
            <select aria-label={`${t("ed.gravedad")}: ${en ? r.en : r.es}`} value={gravedad(r.id)} onChange={(e) => { const g = e.target.value as Gravedad; onCfg((x) => ({ ...x, gravedad: { ...x.gravedad, [r.id]: g } })); }}>
              {GRAVEDADES.map((g) => <option key={g} value={g}>{t(`ed.g.${g}`)}</option>)}
            </select>
          </li>
        ))}</ul>
        {pasada === "correccion" && <>
          <p className="muted">{t("ed.grafias.ayuda")}</p>
          <ul className="ed-reglas">{cfg.grafias.map((g) => <li key={g.id}><span>{g.de} → <b>{g.a}</b></span><button className="icon" aria-label={`${t("his.borrar")}: ${g.de}`} onClick={() => onCfg((e) => ({ ...e, grafias: e.grafias.filter((x) => x.id !== g.id) }))}><Icon name="close" /></button></li>)}</ul>
          <form className="row" onSubmit={(e) => { e.preventDefault(); onCfg((x) => anadirGrafia(x, de, a)); setDe(""); setA(""); }}>
            <input aria-label={t("ed.de")} placeholder={t("ed.de")} value={de} onChange={(e) => setDe(e.target.value)} />
            <input aria-label={t("ed.a")} placeholder={t("ed.a")} value={a} onChange={(e) => setA(e.target.value)} />
            <button type="submit" disabled={!de.trim() || !a.trim()}>{t("ed.anadir")}</button>
          </form>
        </>}
        {cfg.ignorados.length > 0 && <button onClick={() => onCfg((e) => ({ ...e, ignorados: [] }))}>{t("ed.reponer", { n: cfg.ignorados.length })}</button>}
      </details>
      {lista && !avance && !visibles.length && <p role="status" className="ok">{t("ed.nada")}</p>}
      {visibles.length > 0 && <p role="status" className="muted">{t("ed.n", { n: visibles.length })}</p>}
      {visibles.slice(0, MAX).map((h) => (
        <div key={h.clave} className={`cambio ed-${gravedad(h.regla)}`}>
          <p className="muted">{titulos.get(h.escenaId) ?? "—"} · {h.regla} · {t(`ed.g.${gravedad(h.regla)}`)}</p>
          <p>{h.mensaje}</p>
          {h.cita && <blockquote>{h.cita}</blockquote>}
          {h.sug && <p className="muted">{t("ed.sug", { s: h.sug.map((x) => x || "∅").join(", ") })}</p>}
          <div className="row">
            <button onClick={() => onOpen(h.escenaId)}>{t("rev.abrir")}</button>
            <button onClick={() => onCfg((e) => ignorar(e, h.clave))}>{t("his.ignorar")}</button>
          </div>
        </div>
      ))}
      {visibles.length > MAX && <p className="muted">{t("ed.mas", { n: visibles.length - MAX })}</p>}
    </section>
  );
}
