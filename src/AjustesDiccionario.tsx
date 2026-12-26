// Settings › Writing: the words that the writer added to the spell checker (LEN-05). They are on this computer, for all the projects.
import { useEffect, useState } from "react";
import { elegir, guardar } from "./comun/guardar";
import { aTexto, alCambiar, deTexto, ponerPropias, propias } from "./diccionario";
import { anotar } from "./diagnostico";
import { t } from "./i18n";
import { useSettings } from "./settings";
import { SPELL_LANGS, langName } from "./spell";

export function AjustesDiccionario() {
  const { lang } = useSettings();
  const [de, setDe] = useState<string>(lang), [texto, setTexto] = useState(() => aTexto(propias(lang))), [msg, setMsg] = useState("");
  const elegirIdioma = (l: string) => { setDe(l); setTexto(aTexto(propias(l))); setMsg(""); };
  useEffect(() => alCambiar(() => setTexto(aTexto(propias(de)))), [de]); // the editor added a word
  const poner = (ws: string[]) => ponerPropias(de, ws).then(() => { setTexto(aTexto(propias(de))); setMsg(t("dic.guardado", { n: propias(de).length })); }, (e) => { anotar("diccionario.guardar", e); setMsg(t("dic.noGuarda")); });
  const importar = async () => { const f = await elegir(".txt,text/plain"); if (f) await poner([...deTexto(texto), ...deTexto(await f.text())]); };
  return (
    <div className="opcion dic">
      <div className="otexto"><strong>{t("dic.titulo")}</strong><small>{t("dic.ayuda")}</small></div>
      <div className="octrl">
        <select aria-label={t("dic.lengua")} value={de} onChange={(e) => elegirIdioma(e.target.value)}>{SPELL_LANGS.map((l) => <option key={l} value={l}>{langName(l)}</option>)}</select>
        <textarea aria-label={t("dic.palabras")} rows={6} spellCheck={false} value={texto} onChange={(e) => { setTexto(e.target.value); setMsg(""); }} />
        <span className="row">
          <button className="on" disabled={texto === aTexto(propias(de))} onClick={() => void poner(deTexto(texto))}>{t("dic.guardar")}</button>
          <button onClick={() => void importar()}>{t("dic.importar")}</button>
          <button disabled={!propias(de).length} onClick={() => void guardar(`${t("dic.archivo", { l: de })}.txt`, aTexto(propias(de)), "text/plain")}>{t("dic.exportar")}</button>
        </span>
        <span className="muted" role="status">{msg}</span>
      </div>
    </div>
  );
}
