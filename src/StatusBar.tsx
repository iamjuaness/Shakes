// The bar at the bottom: where the project is, the session, and the words. The simple mode has three things (EDI-09): if it is saved, the words of the
// chapter and the words of today. The session is in the menu «Vista».
import { useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { t } from "./i18n";
import { palabrasDoc } from "./SceneEditor";
import { teclaDe } from "./settings";
import { minutosDe, palabrasDe, type Sesion } from "./sesion";
import { countWords, type Node } from "./tree";
import { Icon } from "./ui/Icon";

// The words of the open chapter: they follow each letter, and only this text is drawn again.
function PalabrasCapitulo({ editor, nodo }: { editor: Editor | null; nodo: Node }) {
  const n = useEditorState({ editor, selector: ({ editor: e }) => (e && !e.isDestroyed ? palabrasDoc(e.state.doc) : null) }) ?? countWords(nodo.content);
  return <span>{t("st.words.scene", { n: n + (nodo.goal ? ` / ${nodo.goal}` : "") })}</span>;
}

export interface StatusBarProps {
  warn: string; status: string; fileName: string; lectura: boolean;
  pending?: string; onReconnect: () => void; onSaveAs: () => void; // the name of the file that waits for the permission
  sesion: Sesion | null; minutos: number; descanso: number; onSesion: () => void; // `minutos` draws the bar again each half minute. `descanso`: the minutes of rest that are left, or 0
  enRacha: number; onRacha: () => void;
  editor: Editor | null; nodo?: Node; // the open chapter
  sencillo: boolean;
  hoy: number; metaHoy: number; words: number; goal: number; escritas: number; // `escritas`: the written words of the project, for the session
}
export function StatusBar({ warn, status, fileName, lectura, pending, onReconnect, onSaveAs, sesion, descanso, onSesion, enRacha, onRacha, editor, nodo, sencillo, hoy, metaHoy, words, goal, escritas }: StatusBarProps) {
  const grave = warn.startsWith("⚠");
  return (
        <footer className={`statusbar ${warn || pending ? "" : "callada"}`}>
          {grave && <span role="alert" className="warn">{warn}</span>}
          {/* It is always here: a screen reader announces a change only in an element that it knows (INT-03). */}
          <span role="status" className={warn ? "ok" : fileName ? "estado ok" : "estado"} title={warn || fileName ? undefined : t("st.unsaved.title")}>
            {grave ? null : warn ? warn : <><Icon name={fileName ? "check" : "computer"} />{fileName ? `${fileName} · ${status || t("st.open")}` : status || t("st.unsaved")}</>}
          </span>
          {!warn && !fileName && !pending && !lectura && <button onClick={onSaveAs} title={teclaDe("guardar")}>{t("st.saveHere")}</button>}
          {pending && <button onClick={onReconnect}>{t("st.reconnect", { name: pending })}</button>}
          <span className="spacer" />
          {sesion && !sencillo && <button title={t("ses.terminar")} onClick={onSesion}><Icon name="clock" />{t(sesion.meta ? "ses.en.meta" : "ses.en", { m: minutosDe(sesion, new Date()), n: palabrasDe(sesion, escritas), g: sesion.meta ?? 0 })}{descanso > 0 && ` · ${t("ses.descanso", { m: descanso })}`} · {t("ses.terminar")}</button>}
          {enRacha > 0 && !sencillo && <button className="ghost extra" title={t("streak.title")} onClick={onRacha}><Icon name="flame" />{enRacha === 1 ? t("streak.n1") : t("streak.n", { n: enRacha })}</button>}
          {nodo && <PalabrasCapitulo editor={editor} nodo={nodo} />}
          <span className={sencillo ? undefined : "extra"}>{t("st.today", { n: (hoy < 0 ? `−${-hoy}` : `+${hoy}`) + (metaHoy > 0 ? ` / ${metaHoy}` : "") })}</span>
          {!sencillo && <span>{t("st.words", { n: words })}{goal > 0 && t("st.pct", { n: Math.round((words / goal) * 100) })}</span>}
        </footer>
  );
}
