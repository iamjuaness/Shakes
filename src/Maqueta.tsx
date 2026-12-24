// Pestaña «Maquetar»: ajustes a la izquierda y vista previa a la derecha. Interior (páginas enfrentadas) o cubierta
// completa (contraportada, lomo y portada), cada una con su PDF.
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Lineas } from "./dialog";
import type { Propuesta } from "./indice";
import { Maestras, ProponerIndice, Rotulos } from "./MaquetaPartes";
import { FUENTES, PREAJUSTES, ajustesDe, preajuste } from "./maqueta/ajustes";
import type { Ajustes, NombreFuente } from "./maqueta/ajustes";
import { componer } from "./maqueta/componer";
import type { Maqueta, Pagina } from "./maqueta/componer";
import { GROSOR, cubierta } from "./maqueta/cubierta";
import { maquetaPdf } from "./maqueta/pdf";
import { anadirFuentes, anadirPerfilIcc, cargarFamilia, fuentesPropias, perfilesIcc, pilaCss, reservaDe } from "./maqueta/cargar";
import { cargarGuiones, hayGuiones } from "./maqueta/guiones";
import type { Cortar } from "./maqueta/guiones";
import { letraDe, tieneCifras, vestir } from "./maqueta/fuentes";
import type { Estilo, Familia } from "./maqueta/fuentes";
import { controlDiseno, lineaDe, ordenados, type Problema } from "./publicacion";
import { scenes, type Node } from "./tree";
import { anchoDePagina, elegirImagen, prepararImagenes } from "./imagen";
import { saveBlob } from "./fileio";
import { getLang, t } from "./i18n";
import type { Key } from "./i18n";
import { Icon } from "./ui/Icon";
import { Tabs } from "./ui/Tabs";
import { Empty, Failure, Loading } from "./ui/States";

// The CSS font of a letter: `x…` is the reserve font, and `v` is the small capitals of the normal one.
function cssDe(f: Exclude<Pagina["textos"][number]["f"], "c">, fuente: NombreFuente, reserva: NombreFuente | null, familia: Familia, cifras: boolean) {
  const otra = f[0] === "x" && familia.reserva && reserva, e = (f === "v" ? "r" : f[0] === "x" ? f.slice(1) : f) as Estilo;
  return { fontFamily: pilaCss(otra || fuente, e, letraDe(familia, f).partes.length), ...(f === "v" || cifras ? { fontFeatureSettings: [f === "v" ? '"smcp"' : "", cifras ? '"onum"' : ""].filter(Boolean).join(", ") } : {}) };
}

function Hoja({ p, m, fuente, reserva = null, familia, cifras = false, numero, guias }: { p?: Pagina; m: Maqueta; fuente: NombreFuente; reserva?: NombreFuente | null; familia: Familia; cifras?: boolean; numero: number; guias?: { x: number; y: number; w: number; h: number }[] }) {
  if (!p) return <div className="hoja vacia" style={{ aspectRatio: `${m.w} / ${m.h}` }} />;
  const rects = (encima: boolean) => (p.rects ?? []).filter((r) => !!r.encima === encima).map((r, i) => <rect key={`${encima}${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.color} />);
  return (
    <svg className="hoja" viewBox={`0 0 ${m.w} ${m.h}`} role="img" aria-label={`${t("mq.page")} ${numero}: ${p.textos.map((x) => x.s).join(" ")}`}>
      {rects(false)}
      {(p.imagenes ?? []).map((i, k) => (
        <g key={k}>
          {i.marco && <clipPath id={`mq-marco-${numero}-${k}`}><rect x={i.marco.x} y={i.marco.y} width={i.marco.w} height={i.marco.h} /></clipPath>}
          <image href={i.src} x={i.x} y={i.y} width={i.w} height={i.h} preserveAspectRatio="none" clipPath={i.marco ? `url(#mq-marco-${numero}-${k})` : undefined} />
        </g>
      ))}
      {rects(true)}
      {p.textos.map((x, i) => (
        <text key={i} x={x.x} y={x.y} fontSize={x.size} xmlSpace="preserve" transform={x.giro ? `rotate(90 ${x.x} ${x.y})` : undefined}
          style={{ ...(x.color ? { fill: x.color } : {}), ...(fuente === "courier" || x.f === "c"
            ? { fontFamily: "'Courier New', Courier, monospace", fontWeight: x.f.startsWith("b") ? 700 : 400, fontStyle: x.f.endsWith("i") ? "italic" : "normal" }
            : cssDe(x.f, fuente, reserva, familia, cifras)) }}
          {...(fuente === "courier" || x.f === "c" ? { textLength: [...x.s].length * x.size * 0.6, lengthAdjust: "spacingAndGlyphs" } : {})}>{x.s}</text>
      ))}
      {guias?.map((g, i) => <rect key={`g${i}`} className="mq-guia" x={g.x} y={g.y} width={g.w} height={g.h} />)}
    </svg>
  );
}

// `glosa`: the terms of the style sheet with a definition. `proponer`: the names that can go to the index, and `onIndice` marks them in the text.
interface PropsMaqueta { obra: Node; lang: string; guardado?: Partial<Ajustes>; glosa: [string, string][]; proponer: () => Propuesta[]; onIndice: (ps: Propuesta[]) => void; onProblema: (x: Problema) => void; onChange: (a: Ajustes) => void; onPdf: () => void; onMeta: () => void }
export function MaquetaPanel({ obra: original, lang, guardado, glosa, proponer, onIndice, onProblema, onChange, onPdf, onMeta }: PropsMaqueta) {
  const a = ajustesDe(guardado);
  const set = (p: Partial<Ajustes>) => onChange({ ...a, ...p });
  const [fam, setFam] = useState<{ nombre: string; f: Familia; cortar?: Cortar } | null>(null);
  const [res, setRes] = useState<{ nombre: string; f: Familia } | null>(null); // the reserve font: it loads only if a character is missing (MAQ-06)
  const [error, setError] = useState(""), [vez, setVez] = useState(0); // `vez`: the user tries again
  const [aviso, setAviso] = useState("");
  const [propias, setPropias] = useState<string[]>([]);
  const [modo, setModo] = useState<"interior" | "cubierta">("interior");
  const [guias, setGuias] = useState(true);
  const [pliego, setPliego] = useState(0); // pliego 0: solo la página 1; pliego n: páginas 2n y 2n+1
  const [perfiles, setPerfiles] = useState<string[]>([]), [propuestas, setPropuestas] = useState<Propuesta[] | null>(null);
  // An image that is not a JPEG becomes one, as in the export (MAQ-05).
  const [lista, setLista] = useState<{ de: Node; x: Node } | null>(null), obra = lista?.de === original ? lista.x : original;
  useEffect(() => { let vivo = true; void prepararImagenes(original, anchoDePagina(a)).then((x) => vivo && setLista({ de: original, x })); return () => { vivo = false; }; }, [original]); // eslint-disable-line react-hooks/exhaustive-deps
  const releer = () => Promise.all([fuentesPropias().then((f) => setPropias(Object.keys(f))), perfilesIcc().then((f) => setPerfiles(Object.keys(f)))]);
  useEffect(() => { releer(); }, []);
  useEffect(() => {
    let vivo = true;
    setError("");
    Promise.all([cargarFamilia(a.fuente), cargarGuiones(lang)]).then(
      ([f, cortar]) => vivo && setFam({ nombre: a.fuente, f, cortar }),
      () => vivo && setError(t("mq.error")));
    return () => { vivo = false; };
  }, [a.fuente, lang, propias.length, vez]);

  const clave = useDeferredValue(JSON.stringify(a.glosario ? { ...a, glosa } : a)); // no recomponer en cada tecla
  const m = useMemo(() => {
    const x: Ajustes = JSON.parse(clave);
    if (!fam || fam.nombre !== x.fuente) return null;
    const familia = vestir({ ...fam.f, ...(res && res.nombre === reservaDe(x) ? { reserva: res.f } : {}) }, x);
    return { m: componer(obra, x, familia, lang, fam.cortar), a: x, familia };
  }, [obra, clave, fam, res, lang]);
  const pide = m?.m.faltan.length ? reservaDe(m.a) : null;
  useEffect(() => { if (pide && res?.nombre !== pide) cargarFamilia(pide).then((f) => setRes({ nombre: pide, f }), () => {}); }, [pide]); // eslint-disable-line react-hooks/exhaustive-deps
  const cub = useMemo(() => {
    if (modo !== "cubierta" || !m || !fam) return null;
    const portada = obra.meta?.cover?.startsWith("data:image/jpeg") ? { src: obra.meta.cover, w: obra.meta.cw || 600, h: obra.meta.ch || 900 } : undefined;
    const [src, w, h] = m.a.cubImagen.split("|");
    return cubierta(obra, m.a, m.familia, m.m.paginas.length, src ? { src, w: +w, h: +h } : portada, lang, fam.cortar);
  }, [modo, obra, m, fam, lang]);

  if (obra.kind === "script") return <div className="panel"><p>{t("mq.script")}</p><button className="on" onClick={onPdf}>{t("mq.pdf")}</button></div>;

  const num = (k: "ancho" | "alto" | "sup" | "inf" | "int" | "ext" | "cuerpo" | "interlinea" | "sangria" | "hundido" | "cubSangrado" | "cubLomo", min: number, max: number, step = 0.5) => (
    <label>{t(`mq.${k}` as Key)}
      <input type="number" min={min} max={max} step={step} value={a[k]} onChange={(e) => set({ [k]: Number(e.target.value) })}
        onBlur={() => set({ [k]: Math.min(max, Math.max(min, a[k] || min)) })} />
    </label>
  );
  const sel = <K extends "fuente" | "capitulo" | "cabecera" | "folio" | "notas" | "cubPapel" | "folioPre" | "reserva" | "uso" | "icc">(k: K, opciones: [Ajustes[K], string][]) => (
    <label>{t(`mq.${k}` as Key)}
      <select value={a[k]} onChange={(e) => set({ [k]: e.target.value } as Partial<Ajustes>)}>{opciones.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
    </label>
  );
  const si = (k: "justificar" | "guiones" | "numerar" | "titulos" | "capitular" | "versalitas" | "imagen" | "anteportada" | "portada" | "creditos" | "indice" | "par" | "cubTitulo" | "cubCodigo" | "elzevirianas" | "analitico" | "glosario" | "escenas" | "marcas") => (
    <label className="check"><input type="checkbox" checked={a[k]} onChange={(e) => set({ [k]: e.target.checked })} />{t(`mq.${k}` as Key)}</label>
  );
  const texto = (k: "subtitulo" | "editorial" | "isbn" | "separador") => <label>{t(`mq.${k}` as Key)}<input type="text" value={a[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>;
  const largo = (k: "textoCreditos" | "dedicatoria" | "epigrafe" | "agradecimientos" | "sobreAutor" | "cubContra") => (
    <label>{t(`mq.${k}` as Key)}<textarea rows={3} value={a[k]} placeholder={k === "textoCreditos" ? t("mq.credAuto") : k === "cubContra" ? t("mq.contraAuto") : ""} onChange={(e) => set({ [k]: e.target.value })} /></label>
  );
  const color = (k: "cubFondo" | "cubTexto") => <label>{t(`mq.${k}` as Key)}<input type="color" value={a[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>;

  function nuevoPerfil() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".icc,.icm";
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        const nombre = await anadirPerfilIcc(f);
        setAviso(nombre ? "" : t("mq.icc.malo", { n: f.name }));
        if (!nombre) return;
        await releer();
        set({ icc: nombre });
      } catch { setAviso(t("mq.icc.malo", { n: f.name })); }
    };
    input.click();
  }
  function nuevaFuente() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".ttf,.otf,.woff";
    input.multiple = true;
    input.onchange = async () => {
      try {
        const r = await anadirFuentes([...(input.files ?? [])]);
        await releer();
        setFam(null);
        setAviso(r.mal.map((x) => t(x.error === "licencia" ? "mq.f.licencia" : "mq.f.formato", { n: x.archivo })).join(" "));
        if (r.familias[0]) set({ fuente: `propia:${r.familias[0]}` });
        else setFam(fam);
      } catch { setAviso(t("mq.error")); }
    };
    input.click();
  }
  const imagenCubierta = () => elegirImagen(3000).then((r) => r && set({ cubImagen: `${r.url}|${r.w}|${r.h}` }), () => setAviso(t("img.bad")));
  const pdfCubierta = async () => {
    if (!cub || !fam) return;
    try {
      const icc = a.uso === "imprenta" && a.icc ? (await perfilesIcc())[a.icc] : undefined;
      const data = await maquetaPdf(cub.m, m!.familia, { titulo: obra.title, autor: obra.meta?.author, idioma: lang }, { sangrado: a.cubSangrado, marcas: a.uso === "imprenta" && a.marcas, icc });
      await saveBlob(`${obra.title} - ${t("mq.cubierta")}.pdf`, new Blob([data as BlobPart], { type: "application/pdf" }));
    } catch { setAviso(t("w.export")); }
  };

  // La anchura mínima evita que un valor a medio teclear dé una caja de texto negativa.
  const valido = m && m.a.ancho - m.a.int - m.a.ext >= 40 && m.a.alto - m.a.sup - m.a.inf >= 50 && m.a.cuerpo >= 6 && m.a.interlinea >= 7;
  const total = m?.m.paginas.length ?? 0;
  const pl = Math.min(pliego, Math.floor(total / 2));
  const avisos = m ? ordenados(controlDiseno(obra, m.a, lang, { paginas: total, fallos: m.m.fallos ?? [], ...(a.uso === "imprenta" && a.icc && !perfiles.includes(a.icc) ? { sinPerfil: a.icc } : {}) })) : [];
  const enIndice = useMemo(() => new Set(scenes(original).flatMap(({ scene }) => [...(scene.content ?? "").matchAll(/ data-idx="([^"]+)"/g)].map((x) => x[1]))).size, [original]);
  const fuentes: [NombreFuente, string][] = [...FUENTES, ...propias.map((n): [NombreFuente, string] => [`propia:${n}`, n])];

  return (
    <div className="maqueta">
      <form className="mq-ajustes" onSubmit={(e) => e.preventDefault()}>
        <Tabs className="segmented" label={t("tab.layout")} value={modo} onChange={(x) => setModo(x as "interior" | "cubierta")} items={(["interior", "cubierta"] as const).map((x) => ({ id: x, label: t(`mq.${x}`) }))} />
        {modo === "cubierta" ? (
          <div className="mq-grupo">
            {sel("cubPapel", [["crema", t("mq.papel.crema")], ["blanco", t("mq.papel.blanco")]])}
            {num("cubLomo", 0, 80, 0.1)}<p className="muted">{t("mq.cubLomo.ayuda")}</p>
            {num("cubSangrado", 0, 6, 0.1)}{color("cubFondo")}{color("cubTexto")}
            <button type="button" onClick={imagenCubierta}>{t("mq.cubImagen")}</button>
            {a.cubImagen && <button type="button" onClick={() => set({ cubImagen: "" })}>{t("mq.cubSinImagen")}</button>}
            {si("cubTitulo")}{si("cubCodigo")}{texto("subtitulo")}{texto("isbn")}{largo("cubContra")}
            <label className="check"><input type="checkbox" checked={guias} onChange={(e) => setGuias(e.target.checked)} />{t("mq.guias")}</label>
            <p className="muted">{t("mq.cubNota")}</p>
          </div>
        ) : <>
          <label>{t("mq.preajuste")}
            <select value={a.preajuste} onChange={(e) => onChange(preajuste(a, e.target.value))}>{PREAJUSTES.map((p) => <option key={p.id} value={p.id}>{p[getLang()]}</option>)}</select>
          </label>
          <details open><summary>{t("mq.g.letra")}</summary><div>
            {sel("fuente", fuentes)}
            <button type="button" onClick={nuevaFuente} title={t("mq.f.ayuda")}>{t("mq.f.anadir")}</button>
            {sel("reserva", [["", t("mq.reserva.auto")], ...fuentes.filter(([x]) => x !== a.fuente && x !== "courier")])}
            {fam && tieneCifras(fam.f) && si("elzevirianas")}
            {num("cuerpo", 7, 24)}{num("interlinea", 8, 40)}{num("sangria", 0, 6, 0.1)}{si("justificar")}
            {hayGuiones(lang) ? si("guiones") : <p className="muted">{t("mq.sinGuiones")}</p>}
          </div></details>
          <details><summary>{t("mq.g.pagina")}</summary><div>
            {num("ancho", 80, 300, 0.1)}{num("alto", 100, 420, 0.1)}{num("sup", 5, 60)}{num("inf", 5, 60)}{num("int", 5, 60)}{num("ext", 5, 60)}
          </div></details>
          <details><summary>{t("mq.g.capitulos")}</summary><div>
            {sel("capitulo", [["impar", t("mq.cap.impar")], ["nueva", t("mq.cap.nueva")], ["seguido", t("mq.cap.seguido")]])}
            {num("hundido", 0, 20, 1)}{si("numerar")}{si("titulos")}{si("capitular")}{si("versalitas")}{texto("separador")}
          </div></details>
          <details><summary>{t("mq.g.cabeceras")}</summary><div>
            {sel("cabecera", [["autor-titulo", t("mq.cab.autor")], ["titulo-capitulo", t("mq.cab.capitulo")], ["manuscrito", t("mq.cab.manuscrito")], ["ninguna", t("mq.cab.ninguna")]])}
            {sel("folio", [["abajo", t("mq.folio.abajo")], ["arriba", t("mq.folio.arriba")], ["ninguno", t("mq.cab.ninguna")]])}
            {a.folio !== "ninguno" && sel("folioPre", [["sin", t("mq.folioPre.sin")], ["romano", t("mq.folioPre.romano")]])}
            {sel("notas", [["pie", t("mq.notas.pie")], ["capitulo", t("mq.notas.capitulo")], ["final", t("mq.notas.final")]])}
          </div></details>
          <details><summary>{t("mq.g.paginas")}</summary><div>
            <button type="button" onClick={onMeta}>{t("mq.meta")}</button>
            {si("imagen")}{si("anteportada")}{si("portada")}{si("creditos")}{si("indice")}{si("par")}
            {texto("subtitulo")}{texto("editorial")}{texto("isbn")}
            {largo("textoCreditos")}{largo("dedicatoria")}{largo("epigrafe")}{largo("agradecimientos")}{largo("sobreAutor")}
            <Rotulos a={a} set={set} lang={lang} />
          </div></details>
          <details><summary>{t("ms.titulo")}</summary><div><Maestras a={a} set={set} obra={obra} /></div></details>
          <details><summary>{t("mq.g.indices")}</summary><div>
            {si("analitico")}<p className="muted">{t("idx.ayuda", { n: enIndice })}</p>
            <button type="button" onClick={() => setPropuestas(proponer())}>{t("idx.proponer")}…</button>
            {si("glosario")}<p className="muted">{t("mq.glosario.ayuda", { n: glosa.length })}</p>
            {si("escenas")}<p className="muted">{t("mq.escenas.ayuda")}</p>
          </div></details>
          <details><summary>{t("mq.g.salida")}</summary><div>
            {sel("uso", [["pantalla", t("mq.uso.pantalla")], ["imprenta", t("mq.uso.imprenta")]])}
            {a.uso === "imprenta" && <>
              {num("cubSangrado", 0, 6, 0.1)}{si("marcas")}
              {sel("icc", [["", t("mq.icc.no")], ...[...new Set([...perfiles, a.icc])].filter(Boolean).map((x): [string, string] => [x, x])])}
              <button type="button" onClick={nuevoPerfil}>{t("mq.icc.anadir")}</button>
              <p className="muted">{t("mq.icc.ayuda")}</p>
            </>}
          </div></details>
        </>}
        {aviso && <p className="mq-avisos" role="alert">⚠ {aviso}</p>}
      </form>

      <section className="mq-vista" aria-label={t("mq.preview")} tabIndex={0}
        onKeyDown={(e) => { if (e.key === "ArrowRight") setPliego(Math.min(pl + 1, Math.floor(total / 2))); if (e.key === "ArrowLeft") setPliego(Math.max(0, pl - 1)); }}>
        {error ? <Failure text={error} onRetry={() => setVez(vez + 1)} /> : !m || !fam ? <Loading text={t("mq.loading")} /> : !valido ? <Empty icon="warning" text={t("mq.invalid")} /> : cub ? (
          <>
            <div className="mq-barra"><span>{t("mq.cubStats", { w: cub.ancho.toFixed(1), h: cub.alto.toFixed(1), l: cub.lomo.toFixed(1), p: total })}</span><span className="spacer" /><button className="on" onClick={pdfCubierta}>{t("mq.pdfCubierta")}</button></div>
            <div className="pliego cubierta" style={{ aspectRatio: `${cub.m.w} / ${cub.m.h}` }}>
              <Hoja p={cub.m.paginas[0]} m={cub.m} fuente={m.a.fuente} reserva={reservaDe(m.a)} familia={m.familia} cifras={m.a.elzevirianas} numero={0} guias={guias ? cub.guias : undefined} />
            </div>
            {cub.avisos.length ? <ul className="mq-avisos">{cub.avisos.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="mq-ok">{t("mq.ok")}</p>}
          </>
        ) : (
          <>
            <div className="mq-barra">
              <button disabled={pl === 0} onClick={() => setPliego(pl - 1)} aria-label={t("mq.prev")} title={t("mq.prev")} className="icon"><Icon name="back" /></button>
              <label>{t("mq.page")} <input type="number" min={1} max={total} value={Math.max(1, pl * 2)} onChange={(e) => setPliego(Math.floor((Number(e.target.value) || 1) / 2))} /> / {total}</label>
              <button disabled={pl >= Math.floor(total / 2)} onClick={() => setPliego(pl + 1)} aria-label={t("mq.next")} title={t("mq.next")} className="icon"><Icon name="forward" /></button>
              <span className="spacer" />
              <button className="on" onClick={onPdf}>{t("mq.pdf")}</button>
            </div>
            <div className="pliego">
              <Hoja p={pl ? m.m.paginas[pl * 2 - 1] : undefined} m={m.m} fuente={m.a.fuente} reserva={reservaDe(m.a)} familia={m.familia} cifras={m.a.elzevirianas} numero={pl * 2} />
              <Hoja p={m.m.paginas[pl * 2]} m={m.m} fuente={m.a.fuente} reserva={reservaDe(m.a)} familia={m.familia} cifras={m.a.elzevirianas} numero={pl * 2 + 1} />
            </div>
            <p className="muted">{t("mq.stats", { p: total, w: m.m.palabras, b: (total * GROSOR.blanco).toFixed(1), c: (total * GROSOR.crema).toFixed(1) })}</p>
            {avisos.length ? <div className="mq-lista"><Lineas lineas={avisos.map((x) => ({ ...lineaDe(x), ir: !!x.nodoId || x.lugar === "datos" }))} onIr={(i) => onProblema(avisos[i])} /></div> : <p className="mq-ok">{t("mq.ok")}</p>}
          </>
        )}
      </section>
      {propuestas && <ProponerIndice lista={propuestas} onClose={() => setPropuestas(null)} onAceptar={(ps) => { setPropuestas(null); onIndice(ps); }} />}
    </div>
  );
}
