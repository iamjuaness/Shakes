// Web de Shakes: botones de descarga con la última versión publicada en GitHub y el índice activo de los tutoriales.
// Sin dependencias. Si la API de GitHub no responde, los botones apuntan a la página de versiones.
const REPO = "iamjuaness/Shakes";
const RELEASES = `https://github.com/${REPO}/releases/latest`;

// Cada sistema descarga lo suyo: .exe en Windows, .dmg en Mac. [data-so="win|mac"] fija el sistema de un botón.
const MAC = /Mac/i.test(navigator.userAgent);
const SO = { win: { re: /\.exe$/i, nombre: "Windows", req: "Windows 10 y 11" }, mac: { re: /\.dmg$/i, nombre: "Mac", req: "macOS 10.15 o posterior · Intel y Apple Silicon" } };

async function ultimaVersion() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json();
  const de = (so) => (j.assets || []).find((a) => SO[so].re.test(a.name));
  return { version: String(j.tag_name || "").replace(/^v/, ""), de, pagina: j.html_url || RELEASES, fecha: j.published_at };
}

const soDe = (e) => e.dataset.so || (MAC ? "mac" : "win");
// Texto del botón principal según el sistema de quien visita, antes incluso de responder GitHub.
document.querySelectorAll("[data-descarga]:not([data-so])").forEach((a) => { a.textContent = `⬇ Descargar para ${SO[soDe(a)].nombre}`; });
document.querySelectorAll("[data-otro]").forEach((a) => { a.textContent = MAC ? "¿Usas Windows?" : "¿Usas Mac?"; a.href = "#descargar"; });
document.querySelectorAll("[data-version]:not([data-so])").forEach((e) => { e.textContent = `${SO[MAC ? "mac" : "win"].req} · gratis`; });

ultimaVersion().then((v) => {
  document.querySelectorAll("[data-descarga]").forEach((a) => { const x = v.de(soDe(a)); a.href = x ? x.browser_download_url : v.pagina; });
  const f = v.fecha ? new Date(v.fecha).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" }) : "";
  document.querySelectorAll("[data-version]").forEach((e) => {
    const so = soDe(e), x = v.de(so);
    e.textContent = `Versión ${v.version}${x ? ` · ${(x.size / 1048576).toFixed(1)} MB` : ""}${f ? ` · ${f}` : ""} · ${SO[so].req}`;
  });
}).catch(() => {
  document.querySelectorAll("[data-descarga]").forEach((a) => { a.href = RELEASES; });
});

// Tutoriales: marca en el índice la sección que se está leyendo.
const enlaces = [...document.querySelectorAll(".indice a")];
if (enlaces.length && "IntersectionObserver" in window) {
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) enlaces.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === `#${e.target.id}`));
  }, { rootMargin: "-20% 0px -70% 0px" });
  document.querySelectorAll(".doc article section[id]").forEach((s) => io.observe(s));
}
