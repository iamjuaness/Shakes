// Paleta de acciones (Ctrl+K): escribe lo que quieres hacer o a dónde ir, sin buscar en menús.
import { useEffect, useState } from "react";
import { t } from "./i18n";
import { Modal } from "./ui/Modal";

export interface Accion { grupo: string; nombre: string; tecla?: string; run: () => unknown }
const plano = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const abrirPaleta = () => window.dispatchEvent(new Event("shakes-paleta"));

// Todas las palabras escritas deben aparecer en el grupo o en el nombre, sin importar tildes ni orden.
export const filtrar = <T extends { grupo: string; nombre: string }>(lista: T[], q: string): T[] => {
  const ws = plano(q).split(/\s+/).filter(Boolean);
  return lista.filter((a) => ws.every((w) => plano(a.grupo + " " + a.nombre).includes(w)));
};

export function Paleta({ acciones }: { acciones: () => Accion[] }) {
  const [abierta, setAbierta] = useState(false);
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  useEffect(() => {
    const abrir = () => { setQ(""); setI(0); setAbierta(true); };
    const tecla = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); abrir(); } };
    window.addEventListener("keydown", tecla);
    window.addEventListener("shakes-paleta", abrir);
    return () => { window.removeEventListener("keydown", tecla); window.removeEventListener("shakes-paleta", abrir); };
  }, []);
  useEffect(() => { document.getElementById("pal-" + i)?.scrollIntoView({ block: "nearest" }); }, [i]);
  if (!abierta) return null;
  const lista = filtrar(acciones(), q).slice(0, 60);
  const hacer = (a?: Accion) => { if (!a) return; setAbierta(false); setTimeout(() => void a.run()); }; // after the dialog gives the focus back: the action can move it
  return (
    <Modal className="paleta-modal" label={t("pal.btn")} onClose={() => setAbierta(false)}>
      <div className="dialog paleta">
        <input data-autofocus type="text" value={q} placeholder={t("pal.ph")} role="combobox" aria-label={t("pal.btn")} aria-expanded="true" aria-controls="pal-lista" aria-activedescendant={"pal-" + i}
          onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setI(Math.min(i + 1, lista.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setI(Math.max(i - 1, 0)); }
            else if (e.key === "Enter") { e.preventDefault(); hacer(lista[i]); }
          }} />
        <ul id="pal-lista" role="listbox" aria-label={t("pal.btn")}>
          {lista.map((a, k) => (
            <li key={k} id={"pal-" + k} role="option" aria-selected={k === i} onMouseMove={() => setI(k)} onClick={() => hacer(a)}>{a.nombre}{a.tecla && <kbd>{a.tecla}</kbd>}<span>{a.grupo}</span></li>
          ))}
        </ul>
        {!lista.length && <p className="empty" role="status">{t("pal.none")}</p>}
        <p className="pie">{t("pal.teclas")}</p>
      </div>
    </Modal>
  );
}
