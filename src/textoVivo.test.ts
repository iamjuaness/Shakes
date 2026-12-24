// Ejecutar: node src/textoVivo.test.ts
import assert from "node:assert/strict";
import { crearProyectoVivo, type Tecleo, type Vivo } from "./textoVivo.ts";
import { find, newProject, update, type Project } from "./tree.ts";

const base = newProject("book", "Novela"), ID = base.book.children[0].id;
const conTexto = (p: Project, html: string): Project => ({ ...p, book: update(p.book, ID, (n) => ({ ...n, content: html })) });
const texto = (p: Project) => find(p.book, ID)!.content;
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
// An editor without a screen: `doc` is what the writer sees.
const editor = (id = ID) => { const v = { id, html: "", sucio: false, doc: "", leer: () => v.doc, poner: (h: string) => { v.doc = h; } } as Vivo & { doc: string }; return v; };
const nuevo = (p = base) => {
  const cambios: { p: Project; t?: Tecleo }[] = [], vivo = crearProyectoVivo(p, (q, t) => cambios.push({ p: q, t }));
  const e = editor(), escribir = (s: string) => { e.doc = s; vivo.ensuciar(e); };
  vivo.abrir(e);
  return { vivo, cambios, e, escribir };
};

{ // `actual()` sees the last letter at once; the others wait for the pause
  const { vivo, cambios, escribir } = nuevo();
  escribir("<p>a</p>"); escribir("<p>ab</p>");
  assert.equal(texto(vivo.visto()), "", "una letra no toca el proyecto");
  assert.equal(cambios.length, 0);
  assert.equal(texto(vivo.actual()), "<p>ab</p>", "escribir y leer sin esperar");
  assert.ok(cambios.length === 1 && cambios[0].t!.primero <= cambios[0].t!.ultimo);
  await espera(450);
  assert.equal(cambios.length, 1, "lo que ya se leyó no se vuelve a pasar");
}
{ // The pause, and the limit when the writer does not stop
  const { vivo, cambios, escribir } = nuevo();
  escribir("<p>x</p>");
  await espera(300);
  assert.equal(cambios.length, 0);
  await espera(200);
  assert.equal(texto(vivo.visto()), "<p>x</p>", "400 ms después de la última letra");
  const antes = cambios.length, inicio = Date.now();
  for (let i = 0; cambios.length === antes && Date.now() - inicio < 4000; i++) { escribir(`<p>${i}</p>`); await espera(50); }
  assert.ok(Date.now() - inicio < 2600, "nunca más de 2 s después de la primera");
}
{ // A change from outside never loses what is still in the editor, and it goes to the editor
  const { vivo, e, escribir } = nuevo();
  escribir("<p>Ana llega</p>");
  vivo.cambiar((p) => conTexto(p, texto(p)!.replace("Ana", "Eva")));
  assert.equal(texto(vivo.visto()), "<p>Eva llega</p>");
  assert.equal(e.doc, "<p>Eva llega</p>");
  assert.equal(e.sucio, false);
  escribir("<p>Eva se va</p>");
  vivo.cambiar((p) => ({ ...p, goal: 5 }));
  assert.ok(texto(vivo.visto()) === "<p>Eva se va</p>" && vivo.visto().goal === 5, "cambiar otra cosa también guarda el texto");
  const igual = vivo.visto();
  vivo.cambiar((p) => p);
  assert.equal(vivo.visto(), igual);
}
{ // What goes with the text gets to the project at the same time as the text, in one change
  const { vivo, cambios, escribir } = nuevo();
  vivo.conTexto((p) => ({ ...p, goal: p.goal + 1 }));
  vivo.conTexto((p) => ({ ...p, goal: p.goal + 1 }));
  escribir("<p>con marca</p>");
  assert.equal(cambios.length, 0);
  await espera(450);
  assert.ok(cambios.length === 1 && vivo.visto().goal === 2 && texto(vivo.visto()) === "<p>con marca</p>" && cambios[0].t);
  vivo.conTexto((p) => ({ ...p, goal: 7 }));
  assert.equal(vivo.actual().goal, 7, "also without a letter after it");
}
{ // Close with text that is not saved, and a chapter that is not in the book any more
  const { vivo, e, escribir } = nuevo();
  escribir("<p>último</p>");
  vivo.cerrar(e);
  assert.equal(texto(vivo.visto()), "<p>último</p>");
  vivo.cambiar((p) => conTexto(p, "<p>otro</p>"));
  assert.equal(e.doc, "<p>último</p>", "un editor cerrado no se toca");
  vivo.abrir(e);
  vivo.cambiar((p) => ({ ...p, book: { ...p.book, children: [] } }));
  assert.equal(e.doc, "<p>último</p>", "borrar el capítulo no vacía su editor");
}
{ // A chapter opens in another editor (split view) with the last letters of the first one
  const { vivo, escribir } = nuevo();
  escribir("<p>sin pausa</p>");
  assert.equal(vivo.texto(ID), "<p>sin pausa</p>");
}
{ // `preparar` runs in the same change: one repaint, not two
  const cambios: Project[] = [], vivo = crearProyectoVivo(base, (p) => cambios.push(p), (p) => ({ ...p, goal: p.goal + 1 }));
  vivo.cambiar((p) => ({ ...p, dailyGoal: 9 }));
  assert.ok(cambios.length === 1 && cambios[0].goal === 1 && cambios[0].dailyGoal === 9);
}
console.log("texto vivo ok");
