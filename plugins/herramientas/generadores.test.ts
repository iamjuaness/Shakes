// Ejecutar: node plugins/herramientas/generadores.test.ts  (generadores de lugares y personajes)
import assert from "node:assert/strict";
import * as G from "./generador-lugares/lugares.ts";

let k = 11; const rnd = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
const limpio = (s: string) => assert.ok(!/[{}|]/.test(s), "sin marcas sin resolver: " + s);
{
  const mundos = [["fantasia", "fantasia"], ["scifi", "futuro"], ["historica", "s19"], ["realista", "actual"]] as const;
  for (const [genero, epoca] of mundos) for (const en of [false, true]) {
    const o: G.Opc = { genero: genero as any, epoca: epoca as any, en, cards: [], rnd };
    for (const raiz of G.raices(o)) {
      assert.ok(G.TIPOS[raiz], "tipo raíz válido: " + raiz);
      const s = G.lugarProfundo(o, raiz);
      limpio(s.card.name + s.card.notes);
      assert.ok(s.hijos.length >= 2 && s.gente.length >= 2 && s.ganchos.length >= 1);
      // infinito: se baja 8 niveles sin quedarse sin lugares ni dejar marcas
      let cur = s;
      for (let d = 0; d < 8; d++) {
        const dentro = G.contenido(o, cur, rnd);
        if (!dentro.length) break;
        dentro.forEach((x) => limpio(x.card.name + x.card.notes));
        cur = dentro[0];
      }
      assert.ok(cur.profundidad >= 4, `profundidad suficiente desde ${raiz}: ${cur.profundidad}`);
    }
  }
  // todos los hijos de todos los tipos existen
  for (const [id, t] of Object.entries(G.TIPOS)) for (const h of t.hijos) assert.ok(G.TIPOS[h], `${id} → ${h} no existe`);
  // tono y clima fijos se heredan
  const o: G.Opc = { genero: "fantasia", epoca: "fantasia", en: false, cards: [], rnd, tono: "siniestro", clima: "niebla" };
  const s = G.lugarProfundo(o, "ciudad");
  assert.ok(G.contenido(o, s, rnd).every((x) => x.tono === "siniestro" && x.clima === "niebla"));
  // fichas enlazadas
  const hs = G.contenido(o, s, rnd), mapa = new Map([[s.id, hs]]);
  const cards = G.aFichas(s, mapa, false);
  assert.equal(cards.length, 1 + hs.length);
  assert.equal(cards[0].links!.length, hs.length);
  assert.ok(cards[1].links!.some((l) => l.to === cards[0].id && l.label === "dentro de"));
  console.log("lugares ok");
}
{
  const P = await import("./generador-personajes/personajes.ts");
  const ctx = { genero: "historica" as const, epoca: "s19" as const, en: false, cards: [] as any[], rnd };
  for (let i = 0; i < 20; i++) {
    const h = P.generar(ctx, { rol: "mentor", sexo: "f", edadMin: 30, edadMax: 40, oficio: "médico" });
    assert.equal(h.card.sex, "f");
    assert.ok(Number(h.card.age) >= 30 && Number(h.card.age) <= 40, "edad pedida");
    assert.equal(h.card.job, "médica", "oficio adaptado al género");
    limpio(Object.values(h.card).filter((x) => typeof x === "string").join(" "));
  }
  assert.equal(P.generar(ctx, { nombre: "Ana Soler" }).card.name, "Ana Soler");
  for (const tipo of ["familia", "pareja", "banda"] as const) {
    const g = P.crearGrupo(ctx, tipo, 5);
    assert.ok(g.length >= 2);
    for (const c of g) for (const l of c.links ?? []) assert.ok((g.find((x) => x.id === l.to)?.links ?? []).some((x) => x.to === c.id), `${tipo}: relación de ida y vuelta`);
  }
  const fam = P.crearGrupo({ ...ctx, epoca: "actual" as const, genero: "realista" as const }, "familia", 5);
  const ap = (c: any) => c.name.split(" ").slice(1).join(" ");
  assert.ok(fam.length === 5 && fam.slice(2).every((h) => ap(h) === ap(fam[0]) || !ap(fam[0])), "los hijos llevan los apellidos del padre");
  const hijo = fam[2], papa = fam[0];
  assert.ok(hijo.links!.some((l) => l.to === papa.id && /^hij[oa] de$/.test(l.label)), "el hijo es hijo de");
  console.log("personajes ok");
}
{
  const C = await import("./chat-stories/chat.ts");
  const g = "# borrador\nAna: ¿Dónde estás?\nLuis: En camino\nya casi llego\n[2 horas después]\nAna: [foto] la puerta cerrada\nLuis: mira http://x.y: es un enlace";
  const c = C.leer(g);
  assert.deepEqual(c.personas, ["Ana", "Luis"]);
  assert.equal(c.yo, "Ana");
  assert.equal(c.mensajes.length, 5);
  assert.deepEqual(c.mensajes[1], { tipo: "msg", de: "Luis", texto: "En camino\nya casi llego" }, "la línea sin nombre continúa el mensaje");
  assert.equal(c.mensajes[2].tipo, "nota");
  assert.equal(c.mensajes[3].tipo, "img");
  assert.equal(C.leer(g, "Luis").yo, "Luis");
  assert.equal(C.leer("hola sin nombre").avisos.length, 1);
  const html = C.paginaHtml({ id: "1", titulo: "<Título>", guion: g, tema: "oscuro" }, c, true);
  assert.ok(html.includes("&lt;Título&gt;") && !html.includes("<Título>"), "escapa el título");
  assert.ok(C.burbujas(c).includes('class="b yo"'));
  // P6: the speed comes from the file of the project. It is a number or it is 1.
  const vel = (ritmo: any) => /,V=(.*?);let i=0/.exec(C.paginaHtml({ id: "1", titulo: "", guion: g, tema: "sms", ritmo }, c, true))![1];
  assert.deepEqual([vel(0.5), vel(undefined), vel("1;alert(1)"), vel("</script><script>alert(1)")], ["0.5", "1", "1", "1"]);
  console.log("chat ok");
}
