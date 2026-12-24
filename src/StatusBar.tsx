// The bar at the bottom: where the project is, the session, and the words.
import { useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { t } from "./i18n";
import { palabrasDoc } from "./SceneEditor";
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
  hoy: number; metaHoy: number; words: number; goal: number;
}
export function StatusBar({ warn, status, fileName, lectura, pending, onReconnect, onSaveAs, sesion, descanso, onSesion, enRacha, onRacha, editor, nodo, hoy, metaHoy, words, goal }: StatusBarProps) {
  return (
        <footer className={`statusbar ${warn || pending ? "" : "callada"}`}>
          {warn ? <span role={warn.startsWith("⚠") ? "alert" : "status"} className={warn.startsWith("⚠") ? "warn" : "ok"}>{warn}</span>
            : fileName ? <span className="estado ok" role="status"><Icon name="check" />{`${fileName} · ${status || t("st.open")}`}</span>
            : <span className="estado" title={t("st.unsaved.title")}><Icon name="computer" />{status || t("st.unsaved")}{!pending && !lectura && <button onClick={onSaveAs} title="Ctrl+S">{t("st.saveHere")}</button>}</span>}
          {pending && <button onClick={onReconnect}>{t("st.reconnect", { name: pending })}</button>}
          <span className="spacer" />
          {sesion && <button title={t("ses.terminar")} onClick={onSesion}><Icon name="clock" />{t(sesion.meta ? "ses.en.meta" : "ses.en", { m: minutosDe(sesion, new Date()), n: palabrasDe(sesion, words), g: sesion.meta ?? 0 })}{descanso > 0 && ` · ${t("ses.descanso", { m: descanso })}`} · {t("ses.terminar")}</button>}
          {enRacha > 0 && <button className="ghost extra" title={t("streak.title")} onClick={onRacha}><Icon name="flame" />{enRacha === 1 ? t("streak.n1") : t("streak.n", { n: enRacha })}</button>}
          {nodo && <PalabrasCapitulo editor={editor} nodo={nodo} />}
          <span className="extra">{t("st.today", { n: hoy + (metaHoy > 0 ? ` / ${metaHoy}` : "") })}</span>
          <span>{t("st.words", { n: words })}{goal > 0 && t("st.pct", { n: Math.round((words / goal) * 100) })}</span>
        </footer>
  );
}
