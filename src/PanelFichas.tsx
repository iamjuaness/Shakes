// The cards: the list at the left with its search, the form of a card, and the fields that the user adds (FIC-01).
import { useMemo, useState } from "react";
import { ask, choose, confirmAsk } from "./dialog";
import { CLASES, anadirCampo, buscarFichas, cambiarCampo, cambiarTipo, camposDe, crearTipo, esBase, idTipo, leerEtiquetas, leerTipos, quitarCampo, quitarTipo, usosDe, usosTipo, type Campo, type TipoFicha } from "./fichas";
import { elegirImagen } from "./imagen";
import { getLang, t } from "./i18n";
import { opciones } from "./relations";
import { CARD_TYPES, CHAR_LONG, CHAR_SHORT, mentions, type Card, type CardType, type Node, type Project } from "./tree";
import { Icon } from "./ui/Icon";

const LADO = 1200; // px: the longest side of the image of a card
const nombreTipo = (x: TipoFicha) => (esBase(x.id) ? t(`type.${x.id}`) : x.nombre);
type Cambiar = (f: (p: Project) => Project) => void;

export function ListaFichas({ project, cardId, onAbrir }: { project: Project; cardId: string | null; onAbrir: (id: string) => void }) {
  const [q, setQ] = useState(""), { cards } = project;
  const tipos = leerTipos(project.ext), visibles = useMemo(() => buscarFichas(cards, q), [cards, q]);
  const grupos = [...CARD_TYPES.map((id) => ({ id: id as string, nombre: t(`types.${id}`) })), ...tipos.filter((x) => !esBase(x.id))];
  return (
    <div className="tree">
      {cards.length > 0 && <input type="search" className="filtro" placeholder={t("card.buscar")} aria-label={t("card.buscar")} value={q} onChange={(e) => setQ(e.target.value)} />}
      {q.trim() && <p className="muted cuenta" role="status">{visibles.length ? t("card.halladas", { n: visibles.length }) : t("card.ninguna")}</p>}
      {grupos.map((g) => {
        const suyas = visibles.filter((c) => idTipo(c, tipos) === g.id);
        return suyas.length > 0 && (
          <section key={g.id}>
            <h3>{g.nombre}</h3>
            <ul>
              {suyas.map((c) => (
                <li key={c.id}>
                  <button className={`item ${c.id === cardId ? "active" : ""}`} aria-current={c.id === cardId || undefined} onClick={() => onAbrir(c.id)}><span className="label">{c.name}</span></button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function CardForm({ card, project, onPatch, onLink, onUnlink, onOpenScene, setProject, onAviso }: {
  card: Card;
  project: Project;
  onPatch: (p: Partial<Card>) => void;
  onLink: (to: string, label: string) => void; // la relación se guarda en las dos fichas
  onUnlink: (i: number) => void;
  onOpenScene: (id: string) => void;
  setProject: Cambiar;
  onAviso: (m: string) => void;
}) {
  const { cards } = project, book: Node = project.book;
  const where = mentions(book, card.name, card.alias);
  const tipos = leerTipos(project.ext), tipo = idTipo(card, tipos), campos = camposDe(tipo, tipos).filter((c) => !c.oculto);
  const [etiquetas, setEtiquetas] = useState((card.etiquetas ?? []).join(", ")); // what the user types, with its commas
  const asignar = (id: string) => { const x = tipos.find((y) => y.id === id); onPatch(esBase(id) ? { type: id, tipo: undefined } : { type: x?.base ?? "object", tipo: id }); };
  async function nuevoTipo() {
    const nombre = await ask(t("fic.tipo.ask"));
    if (!nombre?.trim()) return;
    const i = await choose(t("fic.tipo.base", { t: nombre.trim() }), CARD_TYPES.map((k) => t(`type.${k}`)));
    if (i === null) return;
    setProject((p) => { const [q, id] = crearTipo(p, nombre, CARD_TYPES[i]); return { ...q, cards: q.cards.map((c) => (c.id === card.id ? { ...c, type: CARD_TYPES[i], tipo: id } : c)) }; });
  }
  const imagen = () => elegirImagen(LADO).then((r) => r && onPatch({ imagen: r.url }), () => onAviso(t("img.bad")));
  const valor = (c: Campo) => card.campos?.[c.id] ?? "";
  const poner = (c: Campo, v: string) => onPatch({ campos: { ...card.campos, [c.id]: v } });
  // The value of a list that is not in the list now, or of a card that is not there, stays until the user chooses another one.
  const lista = (c: Campo, ops: [string, string][]) => (
    <select value={valor(c)} onChange={(e) => poner(c, e.target.value)}>
      <option value="">—</option>
      {ops.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
      {valor(c) && !ops.some(([id]) => id === valor(c)) && <option value={valor(c)}>{c.tipo === "ficha" ? t("card.deleted") : valor(c)}</option>}
    </select>
  );
  const cortos = campos.filter((c) => c.tipo !== "largo"), largos = campos.filter((c) => c.tipo === "largo");
  return (
    <div className="card-form">
      <div className="cortos">
      <label className="cf">{t("card.type")}<select value={tipo} onChange={(e) => (e.target.value === "+" ? void nuevoTipo() : asignar(e.target.value))}>
        {CARD_TYPES.map((k) => <option key={k} value={k}>{t(`type.${k}`)}</option>)}
        {tipos.filter((x) => !esBase(x.id)).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        <option value="+">{t("fic.tipo.nuevo")}</option>
      </select></label>
      <label className="cf">{t("card.alias")}<input placeholder={t("card.alias.ph")} value={card.alias ?? ""} onChange={(e) => onPatch({ alias: e.target.value })} /></label>
      <label className="cf">{t("card.etiquetas")}<input placeholder={t("card.etiquetas.ph")} value={etiquetas} onChange={(e) => { setEtiquetas(e.target.value); onPatch({ etiquetas: leerEtiquetas(e.target.value) }); }} /></label>
      {card.type === "character" && (
        <>
          <label className="cf">{t("card.sex")}
            <select value={card.sex ?? ""} onChange={(e) => onPatch({ sex: (e.target.value || undefined) as Card["sex"] })}>
              <option value="">{t("card.sex.none")}</option><option value="f">{t("card.sex.f")}</option><option value="m">{t("card.sex.m")}</option>
            </select>
          </label>
          {CHAR_SHORT.map((f) => <label className="cf" key={f}>{t(`card.${f}`)}<input value={card[f] ?? ""} onChange={(e) => onPatch({ [f]: e.target.value })} /></label>)}
        </>
      )}
      {cortos.map((c) => <label className="cf" key={c.id}>{c.nombre}{c.tipo === "opciones" ? lista(c, (c.opciones ?? []).map((o) => [o, o])) : c.tipo === "ficha" ? lista(c, cards.filter((x) => x.id !== card.id).map((x) => [x.id, x.name])) : <input value={valor(c)} onChange={(e) => poner(c, e.target.value)} />}</label>)}
      </div>
      <div className="row">
        {card.imagen && <img className="cover" src={card.imagen} alt={t("card.imagenDe", { n: card.name })} />}
        <button onClick={imagen}>{t(card.imagen ? "card.imagen.otra" : "card.imagen")}</button>
        {card.imagen && <button onClick={() => onPatch({ imagen: undefined })}>{t("card.imagen.quitar")}</button>}
      </div>
      {largos.map((c) => <label className="cf" key={c.id}>{c.nombre}<textarea rows={3} value={valor(c)} onChange={(e) => poner(c, e.target.value)} /></label>)}
      {card.type === "character" ? (
        <>
          {CHAR_LONG.map((f) => <label className="cf" key={f}>{t(`card.${f}`)}<textarea rows={3} value={card[f] ?? ""} onChange={(e) => onPatch({ [f]: e.target.value })} /></label>)}
          {card.notes && <label className="cf">{t("card.notes.extra")}<textarea rows={3} value={card.notes} onChange={(e) => onPatch({ notes: e.target.value })} /></label>}
        </>
      ) : (
        <>
          {!card.notes.trim() && !card.tipo && <div><button onClick={() => onPatch({ notes: t(`tpl.${card.type}` as "tpl.place") })}>{t("tpl.usar")}</button></div>}
          <label className="cf">{t("card.notes.extra")}<textarea placeholder={t("card.notes")} rows={8} value={card.notes} onChange={(e) => onPatch({ notes: e.target.value })} /></label>
        </>
      )}
      <div className="links">
        <h2>{t("card.links")}</h2>
        {(card.links ?? []).map((l, i) => (
          <div key={i} className="row">
            {cards.find((c) => c.id === l.to)?.name ?? t("card.deleted")} — {l.label}
            <button className="icon" aria-label={t("card.unlink")} title={t("card.unlink")} onClick={() => onUnlink(i)}><Icon name="close" /></button>
          </div>
        ))}
        <select value="" aria-label={t("card.relateWith")} onChange={async (e) => {
          const to = e.target.value;
          if (!to) return;
          const ops = opciones(getLang() === "en", card.sex), otra = t("card.relOther");
          const i = await choose(t("card.relType"), [...ops, otra]);
          const label = i === null ? null : i < ops.length ? ops[i] : await ask(t("card.relFree"));
          if (label) onLink(to, label);
        }}>
          <option value="">{t("card.relate")}</option>
          {cards.filter((c) => c.id !== card.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="links">
        <h2>{t("card.appears")}</h2>
        {where.length ? (
          <div className="chips">{where.map(({ scene }) => <button key={scene.id} className="chip" onClick={() => onOpenScene(scene.id)}>{scene.title}</button>)}</div>
        ) : <span className="muted">{t("card.noScenes", { name: card.name })}</span>}
      </div>
      <Campos project={project} tipo={tipos.find((x) => x.id === tipo) ?? { id: tipo, nombre: tipo, base: card.type as CardType, campos: [] }} setProject={setProject} />
    </div>
  );
}

// The fields of the type of the open card. A change here is for all the cards of that type.
function Campos({ project, tipo, setProject }: { project: Project; tipo: TipoFicha; setProject: Cambiar }) {
  const [nombre, setNombre] = useState(""), [clase, setClase] = useState<Campo["tipo"]>("texto");
  const propio = !esBase(tipo.id), usos = usosTipo(project, tipo.id), ocultos = tipo.campos.filter((c) => c.oculto);
  const vecino = (i: number, d: number) => { do i += d; while (tipo.campos[i]?.oculto); return i; }; // the next field that is on the screen
  const mover = (i: number, d: number) => setProject((p) => { const l = [...camposDe(tipo.id, leerTipos(p.ext))]; l.splice(vecino(i, d), 0, ...l.splice(i, 1)); return { ...p, ext: { ...p.ext, fichas: { ...p.ext?.fichas, tipos: leerTipos(p.ext).map((x) => (x.id === tipo.id ? { ...x, campos: l } : x)) } } }; });
  return (
    <details className="links campos">
      <summary>{t("fic.campos", { t: nombreTipo(tipo) })}</summary>
      <p className="muted">{t("fic.ayuda", { t: nombreTipo(tipo) })}</p>
      {propio && <div className="row">
        <label className="fld">{t("fic.tipo.nombre")}<input value={tipo.nombre} onChange={(e) => setProject((p) => cambiarTipo(p, tipo.id, { nombre: e.target.value }))} /></label>
        <button disabled={usos > 0} title={usos ? t("fic.tipo.usado", { n: usos }) : undefined} onClick={() => setProject((p) => quitarTipo(p, tipo.id))}>{t("fic.tipo.quitar")}</button>
        {usos > 0 && <span className="muted">{t("fic.tipo.usado", { n: usos })}</span>}
      </div>}
      {tipo.campos.map((c, i) => !c.oculto && (
        <div key={c.id} className="row">
          <input aria-label={t("fic.campo.nombre")} value={c.nombre} onChange={(e) => setProject((p) => cambiarCampo(p, tipo.id, c.id, { nombre: e.target.value }))} />
          <select aria-label={t("fic.campo.clase")} value={c.tipo} onChange={(e) => setProject((p) => cambiarCampo(p, tipo.id, c.id, { tipo: e.target.value as Campo["tipo"] }))}>{CLASES.map((k) => <option key={k} value={k}>{t(`fic.c.${k}`)}</option>)}</select>
          {c.tipo === "opciones" && <input className="grow" aria-label={t("fic.campo.opciones")} placeholder={t("fic.campo.opciones")} defaultValue={(c.opciones ?? []).join(", ")} onBlur={(e) => { const opciones = leerEtiquetas(e.target.value); setProject((p) => cambiarCampo(p, tipo.id, c.id, { opciones })); }} />}
          <button className="icon" disabled={!tipo.campos[vecino(i, -1)]} aria-label={`${t("fic.subir")}: ${c.nombre}`} title={t("fic.subir")} onClick={() => mover(i, -1)}><Icon name="up" /></button>
          <button className="icon" disabled={!tipo.campos[vecino(i, 1)]} aria-label={`${t("fic.bajar")}: ${c.nombre}`} title={t("fic.bajar")} onClick={() => mover(i, 1)}><Icon name="down" /></button>
          <button className="icon" aria-label={`${t("his.borrar")}: ${c.nombre}`} title={t("his.borrar")} onClick={() => setProject((p) => quitarCampo(p, tipo.id, c.id))}><Icon name="close" /></button>
        </div>
      ))}
      {ocultos.map((c) => (
        <div key={c.id} className="row">
          <span className="muted">{t("fic.oculto", { c: c.nombre, n: usosDe(project, c.id) })}</span>
          <button onClick={() => setProject((p) => cambiarCampo(p, tipo.id, c.id, { oculto: undefined }))}>{t("fic.devolver")}</button>
          <button className="danger" onClick={async () => { if (await confirmAsk(t("fic.borrarAsk", { c: c.nombre, n: usosDe(project, c.id) }), t("fic.borrar"))) setProject((p) => quitarCampo(p, tipo.id, c.id, true)); }}>{t("fic.borrar")}</button>
        </div>
      ))}
      <form className="nuevo" onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) { setProject((p) => anadirCampo(p, tipo.id, { nombre: nombre.trim(), tipo: clase })); setNombre(""); } }}>
        <input value={nombre} placeholder={t("fic.nuevo")} aria-label={t("fic.nuevo")} onChange={(e) => setNombre(e.target.value)} />
        <select value={clase} aria-label={t("fic.campo.clase")} onChange={(e) => setClase(e.target.value as Campo["tipo"])}>{CLASES.map((k) => <option key={k} value={k}>{t(`fic.c.${k}`)}</option>)}</select>
        <button disabled={!nombre.trim()}>{t("his.anadir")}</button>
      </form>
    </details>
  );
}
