import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { enlaceDe } from "./enlaces.ts";
import { limpiarPegado } from "./pegado.ts";

globalThis.DOMParser = new JSDOM().window.DOMParser as any;
const queda = (html: string, sale: string, por: string) => assert.equal(limpiarPegado(html).replace(/\s*\n\s*/g, " ").replace(/> </g, "><").trim(), sale, por);
const li = (nivel: number, signo: string, t: string) => `<p class=MsoListParagraph style='margin-left:36.0pt;text-indent:-18.0pt;mso-list:l0 level${nivel} lfo1'><![if !supportLists]><span style='font-family:Symbol;mso-list:Ignore'>${signo}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp; </span></span><![endif]>${t}<o:p></o:p></p>\n`;

queda(li(1, "·", "uno") + li(2, "o", "dos") + li(2, "o", "tres") + li(1, "·", "cuatro") + "<p class=MsoNormal>Fin</p>",
  "<ul><li><p>uno<o:p></o:p></p><ul><li><p>dos<o:p></o:p></p></li><li><p>tres<o:p></o:p></p></li></ul></li><li><p>cuatro<o:p></o:p></p></li></ul><p>Fin</p>", "a list of Word with two levels");
queda(li(1, "3.", "c") + li(1, "4.", "d") + "<p class=MsoNormal>x</p>" + li(1, "a)", "otra"),
  '<ol start="3"><li><p>c<o:p></o:p></p></li><li><p>d<o:p></o:p></p></li></ol><p>x</p><ol><li><p>otra<o:p></o:p></p></li></ol>', "a list with numbers, and another one");
queda(li(1, "·", "a") + li(1, "1.", "b"), "<ul><li><p>a<o:p></o:p></p></li></ul><ol><li><p>b<o:p></o:p></p></li></ol>", "a change of type is another list");
queda(`<p class=MsoNormal>Hola<a style='mso-footnote-id:ftn1' href="#_ftn1" name="_ftnref1" title=""><span class=MsoFootnoteReference>[1]</span></a>.</p><div style='mso-element:footnote-list'><![if !supportFootnotes]><br clear=all><hr align=left size=1 width="33%"><![endif]><div style='mso-element:footnote' id=ftn1><p class=MsoFootnoteText><a style='mso-footnote-id:ftn1' href="#_ftnref1" name="_ftn1" title=""><span>[1]</span></a> Una nota.</p><p class=MsoFootnoteText>Dos.</p></div></div>`,
  '<p>Hola<span data-pie="Una%20nota.%0ADos."></span>.</p>', "a footnote of Word");
queda(`<p>Mar<a class="sdfootnoteanc" name="sdfootnote1anc" href="#sdfootnote1sym"><sup>1</sup></a></p><div id="sdfootnote1"><p class="sdfootnote"><a class="sdfootnotesym" name="sdfootnote1sym" href="#sdfootnote1anc">1</a>Agua</p></div>`,
  '<p>Mar<span data-pie="Agua"></span></p>', "a footnote of LibreOffice");
queda(`<p>Sol<sup><a href="#ftnt1" id="ftnt_ref1">[1]</a></sup></p><hr><div><p><a href="#ftnt_ref1" id="ftnt1">[1]</a><span>&nbsp;Luz</span></p></div>`,
  '<p>Sol<span data-pie="Luz"></span></p>', "a footnote of Google Docs");
queda(`<b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr" style="line-height:1.38"><span style="font-size:11pt;font-weight:700;color:#f00">A</span><span style="font-style:italic;text-decoration:line-through">b</span></p><br><p><span style="font-weight:400">c <a href="https://x.es" style="text-decoration:none"><span style="text-decoration:underline">d</span></a></span></p><ul><li dir="ltr"><p>1</p></li><ul><li>2</li></ul></ul></b>`,
  '<p><span><strong>A</strong></span><span><s><em>b</em></s></span></p><p><span>c <a href="https://x.es"><span>d</span></a></span></p><ul><li><p>1</p><ul><li>2</li></ul></li></ul>', "Google Docs");
queda("<p class=MsoNormal>a</p><p class=MsoNormal><o:p>&nbsp;</o:p></p><p class=MsoNormal align=center>* * *</p><p class=MsoNormal><b style='mso-bidi-font-weight:normal'>b</b></p>", "<p>a</p><hr><p><b>b</b></p>", "an empty paragraph and a scene cut");
queda("<p>a</p><p></p><p>⁂</p><p>uno<br>dos</p>", "<p>a</p><p></p><hr><p>uno<br>dos</p>", "a page: the empty paragraph can be on purpose");
queda(`<p class=MsoNormal>Se<del cite="mailto:Ana" datetime="2026-01-01T10:00">va</del><ins cite="mailto:Ana" datetime="2026-01-01T10:00">queda</ins><span class=MsoCommentReference><a class=msocomanchor href="#_msocom_1">[A1]</a></span></p><div style='mso-element:comment-list'><p>Un comentario</p></div>`,
  "<p>Se<ins>queda</ins></p>", "the revisions and the comments of Word");
queda('<p>a <del>b</del> <a href="javascript:alert(1)">c</a> <a href="#x">d</a> <span style="color:red" onclick="x()">e</span></p><script>alert(1)</script>', "<p>a <del>b</del> c d <span>e</span></p>", "a page");
queda("<h1 style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>1.<span>&nbsp;</span></span>Uno</h1><p class=MsoTitle>El faro</p>", "<h1>1. Uno</h1><h1>El faro</h1>", "titles");
assert.equal(limpiarPegado("<p>cafe\u0301</p>"), "<p>café</p>");
const mio = '<p data-pm-slice="1 1 []">a<span data-c="k">b</span></p>';
assert.equal(limpiarPegado(mio), mio, "the text of Shakes does not change");

assert.deepEqual(["https://a.es/b", " shakes.app/x ", "ana@mar.es", "mailto:ana@mar.es", "localhost:80", "javascript:alert(1)", "file:///c:/x", "hola", "dos palabras.es", "https://", ""].map(enlaceDe),
  ["https://a.es/b", "https://shakes.app/x", "mailto:ana@mar.es", "mailto:ana@mar.es", null, null, null, null, null, null, null]);
console.log("pegado ok");
