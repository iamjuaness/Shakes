// Lectores beta (puro): una copia del libro en un solo .html que cualquiera abre en el navegador para comentar
// (seleccionar texto y reaccionar, comentar el capítulo, marcar dónde dejó de leer) y devolver un .json con sus notas.
// Shakes junta las respuestas de varios lectores en los comentarios del proyecto. Sin servidor: todo viaja en archivos.
// Test: node src/beta.test.ts
import { xhtmlBody, type Xhtml } from "./export.ts";
import { htmlFinal, scenes } from "./tree.ts";
import type { Node } from "./tree.ts";
import type { Comentario } from "./revision.ts";

export type TipoBeta = "gusta" | "confuso" | "aburre" | "paro";
export const TIPOS: TipoBeta[] = ["gusta", "confuso", "aburre", "paro"];
export const ICONO: Record<TipoBeta, string> = { gusta: "❤", confuso: "?", aburre: "💤", paro: "✋" };
export interface ComentarioBeta extends Comentario { tipo?: TipoBeta; lector?: boolean }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
// Notas al pie como superíndice con su texto al pasar el ratón. The text goes through the reader of the exports, which makes the page again from its
// blocks: a script or an event in the project of another person does not reach the page.
const PAGINA: Xhtml = { nota: (n) => `<sup title="${esc(n.replace(/[\u0002\u0003]/g, ""))}">*</sup>`, imagen: (i) => i.src, entrada: () => "", escena: () => "" };
const limpiar = (c: Node) => xhtmlBody({ id: c.id, kind: c.kind, title: "", content: htmlFinal(c.content), children: [] }, undefined, 0, PAGINA);

const TX = {
  es: { nombre: "Tu nombre", hola: "Gracias por leer. Selecciona cualquier frase para reaccionar o comentar. Al final de cada capítulo puedes dejar tu opinión.", gusta: "Me gusta", confuso: "Confuso", aburre: "Aburrido", paro: "Aquí dejé de leer", comentar: "Comentar…", pide: "Tu comentario", general: "¿Qué te pareció este capítulo?", enviar: "Descargar mis comentarios", envia: "Descarga el archivo y envíaselo a quien escribió el libro.", n: "comentarios", n1: "comentario", borrar: "Quitar", indice: "Capítulos", falta: "Escribe tu nombre arriba antes de descargar." },
  en: { nombre: "Your name", hola: "Thanks for reading. Select any sentence to react or comment. At the end of each chapter you can share your thoughts.", gusta: "I like it", confuso: "Confusing", aburre: "Boring", paro: "I stopped reading here", comentar: "Comment…", pide: "Your comment", general: "What did you think of this chapter?", enviar: "Download my comments", envia: "Download the file and send it to the author.", n: "comments", n1: "comment", borrar: "Remove", indice: "Chapters", falta: "Type your name at the top before downloading." },
};

// El .html para lectores. `lang`: idioma de la interfaz de la copia.
export function htmlLectores(obra: Node, lang: "es" | "en", autor = ""): string {
  const x = TX[lang];
  const caps = scenes(obra);
  const cuerpo = caps.map(({ scene: c }) => `<section data-cap="${esc(c.id)}" data-titulo="${esc(c.title)}"><h2>${esc(c.title)}</h2>${limpiar(c)}
<div class="fin"><textarea rows="3" placeholder="${esc(x.general)}"></textarea><button type="button" class="paro">✋ ${esc(x.paro)}</button><ul class="notas"></ul></div></section>`).join("\n");
  const indice = caps.map(({ scene: c }) => `<li><a href="#" data-ir="${esc(c.id)}">${esc(c.title)}</a></li>`).join("");
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(obra.title)}</title>
<style>
body{margin:0;font:19px/1.7 Georgia,serif;color:#1f1b2d;background:#f7f6fb}
main{max-width:680px;margin:0 auto;padding:24px 20px 120px}
header{position:sticky;top:0;background:#fff;border-bottom:1px solid #e1def0;padding:10px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font:14px system-ui,sans-serif;z-index:2}
header input{font:inherit;padding:5px 8px;border:1px solid #ccc;border-radius:6px}
header .spacer{flex:1}
button{font:14px system-ui,sans-serif;padding:6px 10px;border:1px solid #d6d1ea;border-radius:6px;background:#fff;cursor:pointer}
button.on{background:#6240d8;color:#fff;border-color:#6240d8}
.imagen{text-align:center}.imagen img{max-width:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #888;padding:.3em}
h1{font-size:30px;line-height:1.2}h2{margin-top:2.4em;line-height:1.25}
.fin{border-top:1px dashed #ccc;margin-top:2em;padding-top:1em;font:14px system-ui,sans-serif}
.fin textarea{width:100%;box-sizing:border-box;font:inherit;padding:8px;border:1px solid #ccc;border-radius:6px}
.notas{padding-left:18px}.notas li{margin:4px 0}.notas q{color:#6e6984}
#barra{position:absolute;display:none;gap:4px;background:#fff;border:1px solid #d6d1ea;border-radius:8px;padding:4px;box-shadow:0 4px 14px rgb(0 0 0/.15);z-index:3}
details{font:14px system-ui,sans-serif;margin:8px 0}
.aviso{color:#6e6984;font:14px system-ui,sans-serif}
</style></head><body>
<header><strong>${esc(obra.title)}</strong><label>${esc(x.nombre)} <input id="lector" autocomplete="name"></label><span class="spacer"></span><span id="cuenta" class="aviso"></span><button id="enviar" class="on">${esc(x.enviar)}</button></header>
<div id="barra">${TIPOS.filter((t) => t !== "paro").map((t) => `<button type="button" data-tipo="${t}">${ICONO[t]} ${esc(x[t])}</button>`).join("")}<button type="button" data-tipo="">✎ ${esc(x.comentar)}</button></div>
<main><h1>${esc(obra.title)}</h1>${autor ? `<p>${esc(autor)}</p>` : ""}<p class="aviso">${esc(x.hola)}</p><p class="aviso">${esc(x.envia)}</p>
<details><summary>${esc(x.indice)}</summary><ol>${indice}</ol></details>
${cuerpo}
</main>
<script>
(function(){
var OBRA=${JSON.stringify(obra.id).replace(/</g, "\\u003c")},TITULO=${JSON.stringify(obra.title).replace(/</g, "\\u003c")},TX=${JSON.stringify(x).replace(/</g, "\\u003c")};
var CLAVE="shakes-beta-"+OBRA,st={lector:"",notas:[],generales:{}};
try{var g=JSON.parse(localStorage.getItem(CLAVE)||"null");if(g)st=g;}catch(e){}
var guarda=function(){try{localStorage.setItem(CLAVE,JSON.stringify(st));}catch(e){}pinta();};
var id=function(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8);};
var nombre=document.getElementById("lector");nombre.value=st.lector;nombre.oninput=function(){st.lector=nombre.value;guarda();};
var ICON=${JSON.stringify(ICONO)};
function pinta(){
  document.querySelectorAll("section").forEach(function(s){
    var cap=s.dataset.cap,ul=s.querySelector(".notas");ul.textContent="";
    st.notas.filter(function(n){return n.cap===cap;}).forEach(function(n){
      var li=document.createElement("li");li.textContent=(n.tipo?ICON[n.tipo]+" ":"")+(n.texto||"")+" ";
      if(n.cita){var q=document.createElement("q");q.textContent=n.cita;li.appendChild(q);}
      var b=document.createElement("button");b.textContent=TX.borrar;b.onclick=function(){st.notas=st.notas.filter(function(x){return x.id!==n.id;});guarda();};
      li.appendChild(document.createTextNode(" "));li.appendChild(b);ul.appendChild(li);
    });
    var ta=s.querySelector("textarea");if(document.activeElement!==ta)ta.value=st.generales[cap]||"";
  });
  var total=st.notas.length+Object.keys(st.generales).filter(function(k){return st.generales[k].trim();}).length;
  document.getElementById("cuenta").textContent=total?total+" "+(total===1?TX.n1:TX.n):"";
}
document.querySelectorAll("section").forEach(function(s){
  var cap=s.dataset.cap;
  s.querySelector("textarea").oninput=function(e){st.generales[cap]=e.target.value;guarda();};
  s.querySelector(".paro").onclick=function(){st.notas.push({id:id(),cap:cap,capitulo:s.dataset.titulo,cita:"",texto:TX.paro,tipo:"paro",fecha:new Date().toISOString()});guarda();};
});
document.querySelectorAll("[data-ir]").forEach(function(a){a.onclick=function(e){e.preventDefault();var s=document.querySelector('section[data-cap="'+a.dataset.ir+'"]');if(s)s.scrollIntoView();};});
var barra=document.getElementById("barra"),sel=null;
document.addEventListener("selectionchange",function(){
  var s=getSelection();if(!s||s.isCollapsed||!s.rangeCount){if(!barra.contains(document.activeElement))setTimeout(function(){if(getSelection().isCollapsed)barra.style.display="none";},200);return;}
  var r=s.getRangeAt(0),sec=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer.closest("section"):r.commonAncestorContainer.parentElement.closest("section");
  if(!sec||sec.querySelector(".fin").contains(r.commonAncestorContainer)){barra.style.display="none";return;}
  var b=r.getBoundingClientRect();sel={cap:sec.dataset.cap,capitulo:sec.dataset.titulo,cita:s.toString().trim().slice(0,500)};
  barra.style.display="flex";barra.style.top=(scrollY+b.bottom+6)+"px";barra.style.left=Math.max(8,scrollX+b.left)+"px";
});
barra.querySelectorAll("button").forEach(function(b){b.onmousedown=function(e){e.preventDefault();};b.onclick=function(){
  if(!sel)return;var tipo=b.dataset.tipo,texto=tipo?TX[tipo]:prompt(TX.pide);if(!tipo&&!texto)return;
  st.notas.push({id:id(),cap:sel.cap,capitulo:sel.capitulo,cita:sel.cita,texto:texto,tipo:tipo||undefined,fecha:new Date().toISOString()});
  barra.style.display="none";getSelection().removeAllRanges();guarda();
};});
document.getElementById("enviar").onclick=function(){
  if(!st.lector.trim()){alert(TX.falta);nombre.focus();return;}
  var gen=Object.keys(st.generales).filter(function(k){return st.generales[k].trim();}).map(function(k){var s=document.querySelector('section[data-cap="'+k+'"]');return {id:"g-"+k,cap:k,capitulo:s?s.dataset.titulo:"",cita:"",texto:st.generales[k].trim(),fecha:new Date().toISOString()};});
  var datos={shakesBeta:1,obra:OBRA,titulo:TITULO,lector:st.lector.trim(),comentarios:st.notas.concat(gen)};
  var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(datos,null,1)],{type:"application/json"}));
  a.download=TITULO+" - "+st.lector.trim()+".json";a.click();
};
pinta();
})();
</script></body></html>`;
}

export interface RespuestaBeta { lector: string; obra: string; comentarios: { id: string; cap: string; capitulo: string; cita: string; texto: string; tipo?: TipoBeta; fecha: string }[] }

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
// Valida un .json devuelto por un lector (viene de fuera: solo se aceptan cadenas acotadas). null si no es una respuesta.
export function leerRespuesta(raw: unknown): RespuestaBeta | null {
  const r = raw as any;
  if (!r || typeof r !== "object" || r.shakesBeta !== 1 || !Array.isArray(r.comentarios)) return null;
  const lector = txt(r.lector, 80).trim();
  if (!lector) return null;
  return {
    lector, obra: txt(r.obra, 100),
    comentarios: r.comentarios.slice(0, 5000).flatMap((c: any) => {
      if (!c || typeof c !== "object") return [];
      const texto = txt(c.texto, 5000).trim(), cita = txt(c.cita, 1000).trim();
      if (!texto && !cita) return [];
      const tipo = TIPOS.includes(c.tipo) ? (c.tipo as TipoBeta) : undefined;
      const fecha = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(c.fecha) ? c.fecha : new Date().toISOString();
      return [{ id: txt(c.id, 60) || Math.random().toString(36).slice(2), cap: txt(c.cap, 100), capitulo: txt(c.capitulo, 300), cita, texto, tipo, fecha }];
    }),
  };
}

// Convierte una respuesta en comentarios del proyecto. El capítulo se busca por id, luego por título y luego por la cita.
// Los que ya estaban (mismo lector y mismo id) no se repiten: cargar dos veces el mismo archivo no duplica nada.
export function aComentarios(r: RespuestaBeta, obra: Node, existentes: Comentario[]): ComentarioBeta[] {
  const caps = scenes(obra).map((s) => s.scene);
  const ya = new Set(existentes.map((c) => c.id));
  return r.comentarios.flatMap((c) => {
    const id = `beta:${r.lector}:${c.id}`;
    if (ya.has(id)) return [];
    const cap = caps.find((x) => x.id === c.cap) ?? caps.find((x) => x.title.trim().toLowerCase() === c.capitulo.trim().toLowerCase()) ?? (c.cita ? caps.find((x) => (x.content ?? "").includes(esc(c.cita))) : undefined) ?? caps[0];
    return [{ id, cap: cap?.id ?? "", cita: c.cita, texto: c.texto, autor: r.lector, fecha: c.fecha, tipo: c.tipo, lector: true }];
  });
}

// Resumen por capítulo: cuántas reacciones de cada tipo y cuántos lectores dejaron de leer ahí.
export function resumen(comentarios: ComentarioBeta[], obra: Node) {
  return scenes(obra).map(({ scene }) => {
    const de = comentarios.filter((c) => c.lector && c.cap === scene.id);
    return { id: scene.id, titulo: scene.title, n: de.length, ...Object.fromEntries(TIPOS.map((t) => [t, de.filter((c) => c.tipo === t).length])) as Record<TipoBeta, number> };
  });
}
