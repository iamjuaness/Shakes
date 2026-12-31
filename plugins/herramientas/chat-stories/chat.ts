// Puro: Chat Stories. El autor escribe el chat como un guion («Ana: hola») y se convierte en mensajes, una vista
// de teléfono y una página HTML que lo reproduce con «escribiendo…». Test: node plugins/herramientas/generadores.test.ts
export type Tema = "claro" | "oscuro" | "sms";
export const TEMAS: [Tema, string, string][] = [["claro", "Mensajería clara", "Light messenger"], ["oscuro", "Mensajería oscura", "Dark messenger"], ["sms", "SMS azul", "Blue SMS"]];
export interface Historia { id: string; titulo: string; guion: string; tema: Tema; yo?: string; ritmo?: number } // yo: quién va a la derecha (si falta, el primero que habla)
export type Mensaje = { tipo: "msg" | "img"; de: string; texto: string } | { tipo: "nota"; texto: string };
export interface Chat { mensajes: Mensaje[]; personas: string[]; yo: string; avisos: string[] }

// Línea → mensaje. «[texto]» o «*texto*»: nota del sistema («2 horas después»). «Nombre: [img] descripción»: imagen.
// «#…»: comentario del autor (no sale). Una línea sin «Nombre:» continúa el mensaje anterior.
export function leer(guion: string, yoPedido?: string): Chat {
  const mensajes: Mensaje[] = [], personas: string[] = [], avisos: string[] = [];
  guion.split("\n").forEach((cruda, n) => {
    const l = cruda.trim();
    if (!l || l.startsWith("#")) return;
    const nota = l.match(/^\[(.+)\]$|^\*(.+)\*$/);
    if (nota) return void mensajes.push({ tipo: "nota", texto: (nota[1] ?? nota[2]).trim() });
    const m = l.match(/^([^:[\]*]{1,30}?)\s*:\s*(.+)$/);
    if (!m || m[1].trim().split(/\s+/).length > 3) {
      const ult = mensajes[mensajes.length - 1];
      if (ult && ult.tipo === "msg") ult.texto += "\n" + l;
      else avisos.push(`${n + 1}: «${l.slice(0, 30)}» no tiene «Nombre: mensaje»`);
      return;
    }
    const de = m[1].trim();
    if (!personas.includes(de)) personas.push(de);
    const img = m[2].match(/^\[(?:img|imagen|foto|image|photo)\]\s*(.*)$/i);
    mensajes.push(img ? { tipo: "img", de, texto: img[1] || "📷" } : { tipo: "msg", de, texto: m[2].trim() });
  });
  const yo = yoPedido && personas.includes(yoPedido) ? yoPedido : personas[0] ?? "";
  return { mensajes, personas, yo, avisos };
}

// Color estable por nombre (para el nombre de quien habla y su avatar).
export const colorDe = (n: string) => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 55% 42%)`; };

export const textoPlano = (c: Chat) => c.mensajes.map((m) => (m.tipo === "nota" ? `[${m.texto}]` : m.tipo === "img" ? `${m.de}: [foto] ${m.texto}` : `${m.de}: ${m.texto}`)).join("\n");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const CSS: Record<Tema, string> = {
  claro: "--bg:#e9e4dc;--yo:#d9fdd3;--otro:#fff;--txt:#111;--sub:#667781;--barra:#075e54;--barraTxt:#fff",
  oscuro: "--bg:#0b141a;--yo:#005c4b;--otro:#202c33;--txt:#e9edef;--sub:#8696a0;--barra:#202c33;--barraTxt:#e9edef",
  sms: "--bg:#fff;--yo:#0b84fe;--otro:#e9e9eb;--txt:#000;--sub:#8e8e93;--barra:#f6f6f6;--barraTxt:#000",
};
export const cssChat = (t: Tema) => `.chat{${CSS[t]};background:var(--bg);color:var(--txt);font:15px/1.35 system-ui,sans-serif;display:flex;flex-direction:column;gap:6px;padding:12px}
.chat .b{max-width:78%;padding:7px 11px;border-radius:14px;background:var(--otro);align-self:flex-start;white-space:pre-wrap;word-break:break-word;box-shadow:0 1px 1px #0002}
.chat .b.yo{align-self:flex-end;background:var(--yo)}${t === "sms" ? ".chat .b.yo{color:#fff}" : ""}
.chat .n{font-size:12px;font-weight:600;display:block;margin-bottom:1px}.chat .nota{align-self:center;font-size:12px;color:var(--sub);background:#0001;padding:2px 10px;border-radius:10px}
.chat .img{display:block;font-size:13px;color:var(--sub);border:1px dashed var(--sub);border-radius:8px;padding:18px 24px}
.chat .esc{display:inline-flex;gap:3px;padding:10px 12px}.chat .esc i{width:6px;height:6px;border-radius:50%;background:var(--sub);animation:p 1s infinite}.chat .esc i:nth-child(2){animation-delay:.15s}.chat .esc i:nth-child(3){animation-delay:.3s}@keyframes p{50%{opacity:.25}}`;

// El mensaje como HTML. `grupo`: mostrar el nombre solo si habla otra persona que en el mensaje anterior.
export function burbujas(c: Chat): string {
  let prev = "";
  return c.mensajes.map((m) => {
    if (m.tipo === "nota") { prev = ""; return `<div class="nota">${esc(m.texto)}</div>`; }
    const nombre = m.de !== c.yo && m.de !== prev ? `<span class="n" style="color:${colorDe(m.de)}">${esc(m.de)}</span>` : "";
    prev = m.de;
    return `<div class="b ${m.de === c.yo ? "yo" : ""}">${nombre}${m.tipo === "img" ? `<span class="img">🖼 ${esc(m.texto)}</span>` : esc(m.texto)}</div>`;
  }).join("");
}

// Página independiente que reproduce el chat mensaje a mensaje; toca para saltar la espera.
export function paginaHtml(h: Historia, c: Chat, es: boolean): string {
  const ritmo = Number(h.ritmo) || 1; // the file of the project can have any value here, and this goes in a script
  return `<!DOCTYPE html><html lang="${es ? "es" : "en"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(h.titulo)}</title>
<style>body{margin:0;background:#222;display:flex;justify-content:center}main{width:100%;max-width:420px;min-height:100vh;display:flex;flex-direction:column;background:var(--bg)}
header{background:var(--barra);color:var(--barraTxt);padding:12px 16px;font-weight:600;position:sticky;top:0}${cssChat(h.tema)}
.chat{flex:1}button{margin:10px auto;padding:8px 18px;border:0;border-radius:18px;background:var(--barra);color:var(--barraTxt);cursor:pointer}</style>
<body><main class="chat" style="padding:0"><header>${esc(h.titulo)}</header><div id="c" class="chat" style="flex:1"></div><button id="r" hidden>${es ? "↻ Volver a empezar" : "↻ Replay"}</button></main>
<script>
const M=${JSON.stringify(burbujas(c).split(/(?=<div class="(?:b|nota))/))},V=${ritmo};let i=0,t;const c=document.getElementById("c"),r=document.getElementById("r");
function paso(){if(i>=M.length){r.hidden=false;return}const e=document.createElement("div");e.className="b esc";e.innerHTML="<i></i><i></i><i></i>";const sig=M[i];const yo=/class="b yo"/.test(sig),nota=/class="nota"/.test(sig);
if(nota){c.insertAdjacentHTML("beforeend",sig);i++;t=setTimeout(paso,600*V);scrollTo(0,1e6);return}
if(yo)e.classList.add("yo");c.appendChild(e);scrollTo(0,1e6);t=setTimeout(()=>{e.remove();c.insertAdjacentHTML("beforeend",sig);i++;scrollTo(0,1e6);t=setTimeout(paso,350*V)},Math.min(1800,500+sig.length*8)*V)}
document.body.onclick=e=>{if(e.target===r)return;clearTimeout(t);const x=c.querySelector(".esc");if(x)x.remove();if(i<M.length){c.insertAdjacentHTML("beforeend",M[i++]);scrollTo(0,1e6);t=setTimeout(paso,350*V)}};
r.onclick=()=>{c.innerHTML="";i=0;r.hidden=true;paso()};paso();
</script></html>`;
}
