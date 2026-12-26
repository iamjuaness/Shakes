// What the head of a chapter shows for its type of work (block 13): the form of a poem, the date of an entry of a diary, and the data of a letter.
import { useMemo } from "react";
import { CampoFecha } from "../CampoFecha";
import { leerCrono } from "../cronologia";
import { ask } from "../dialog";
import type { DatosEscena } from "../escena";
import { textoFecha } from "../fecha";
import { getLang, t } from "../i18n";
import { conMedida, resumenDe, versosDe } from "../metrica";
import { primera } from "../tramos";
import type { Card, Formato, Node, Project } from "../tree";
import { antesDeTiempo, cartasDe } from "./cartas";
import { desordenadas, diariosDe, fechaDelTitulo } from "./diario";

export interface PropsCabeza {
  node: Node; obra: Node; formato: Formato; lang: string; cards: Card[]; ext: Project["ext"]; metrica: boolean;
  onMeta: (patch: Partial<DatosEscena>, escena: string) => void; onNuevaFicha: (type: "character" | "place", name: string) => string;
}
export function CabezaForma(p: PropsCabeza) {
  return p.formato === "poetry" ? p.metrica && conMedida(p.lang) ? <Poema html={p.node.content} lang={p.lang} /> : null : p.formato === "diary" ? <Entrada {...p} /> : p.formato === "letters" ? <Carta {...p} /> : null;
}

// «Soneto · 14 versos · 11 sílabas · rima consonante ABBA ABBA CDC DCD»
function Poema({ html, lang }: { html?: string; lang: string }) {
  const r = useMemo(() => resumenDe(versosDe(html), lang), [html, lang]);
  if (!r.versos) return null;
  return <p className="forma-poema muted">{[r.forma && t(`met.f.${r.forma}`), r.versos === 1 ? t("met.verso") : t("met.versos", { n: r.versos }), r.medida && t("met.medida", { n: r.medida }), r.versos > 1 && t(`met.r.${r.tipo}`, { r: r.rima })].filter(Boolean).join(" · ")}</p>;
}

function Entrada({ node, obra, lang, ext, onMeta }: PropsCabeza) {
  const id = primera(node), fecha = node.escenas?.[id]?.fecha, { calendario } = leerCrono(ext), deTitulo = !fecha && !calendario ? fechaDelTitulo(node.title, lang) : null;
  const mal = useMemo(() => desordenadas(diariosDe(obra)[0] ?? [], calendario).has(id), [obra, calendario, id]);
  return (
    <div className="cabeza-forma">
      <div className="fld">{t("dia.fecha")}<CampoFecha key={id} valor={fecha} calendario={calendario} nombre={t("dia.fecha")} onChange={(f) => onMeta({ fecha: f }, id)} /></div>
      {deTitulo && <button type="button" onClick={() => onMeta({ fecha: deTitulo }, id)}>{t("dia.usar", { f: textoFecha(deTitulo, getLang()) })}</button>}
      {mal && <p className="warn" role="status">{t("dia.mal")}</p>}
    </div>
  );
}

function Carta({ node, obra, cards, ext, onMeta, onNuevaFicha }: PropsCabeza) {
  const id = primera(node), d = node.escenas?.[id] ?? {}, crono = leerCrono(ext), cartas = useMemo(() => cartasDe(obra), [obra]), antes = antesDeTiempo(cartas, crono.calendario).get(node.id);
  const ficha = (campo: "remite" | "destinatario" | "lugar", type: "character" | "place") => {
    const lista = cards.filter((c) => c.type === type), valor = d[campo] ?? "";
    const elegir = async (v: string) => {
      if (v !== "+") return onMeta({ [campo]: v }, id);
      const nombre = (await ask(t(type === "place" ? "car.lugarNuevo" : "car.nuevo")))?.trim();
      if (nombre) onMeta({ [campo]: onNuevaFicha(type, nombre) }, id);
    };
    return (
      <label className="fld">{t(`car.${campo}`)}
        <select value={valor} onChange={(e) => void elegir(e.target.value)}>
          <option value="">—</option>
          {lista.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          {valor && !lista.some((c) => c.id === valor) && <option value={valor}>{t("esc.huerfana")}</option>}
          <option value="+">{t("car.otro")}</option>
        </select>
      </label>
    );
  };
  return (
    <div className="cabeza-forma">
      {ficha("remite", "character")}{ficha("destinatario", "character")}{ficha("lugar", "place")}
      <div className="fld">{t("car.fecha")}<CampoFecha key={id} valor={d.fecha} calendario={crono.calendario} nombre={t("car.fecha")} onChange={(fecha) => onMeta({ fecha }, id)} /></div>
      <label className="fld">{t("car.responde")}
        <select value={d.responde ?? ""} onChange={(e) => onMeta({ responde: e.target.value }, id)}>
          <option value="">—</option>
          {cartas.filter((c) => c.id !== node.id).map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
          {d.responde && !cartas.some((c) => c.id === d.responde) && <option value={d.responde}>{t("car.borrada")}</option>}
        </select>
      </label>
      {antes && <p className="warn" role="status">{t("car.antes", { t: antes.titulo, f: textoFecha(antes.fecha!, getLang(), crono) })}</p>}
    </div>
  );
}
