import assert from "node:assert/strict";
import { ACCIONES, accionDe, atajoDe, choque, comboDe, verAtajo } from "./atajos.ts";

const tecla = (key: string, code: string, m = "", alt = false) => ({ key, code, ctrlKey: m.includes("c"), metaKey: m.includes("m"), altKey: m.includes("a"), shiftKey: m.includes("s"), getModifierState: (k: string) => alt && k === "AltGraph" });
assert.equal(comboDe(tecla("s", "KeyS", "c")), "Ctrl+S");
assert.equal(comboDe(tecla("S", "KeyS", "ms")), "Ctrl+Shift+S", "Cmd is Ctrl");
assert.equal(comboDe(tecla("ы", "KeyS", "c")), "Ctrl+S", "a Russian keyboard");
assert.equal(comboDe(tecla("a", "KeyQ", "c")), "Ctrl+A", "a French keyboard: the letter, not its place");
assert.equal(comboDe(tecla("!", "Digit1", "cs")), "Ctrl+Shift+1");
assert.equal(comboDe(tecla("@", "Digit2", "ca", true)), "", "AltGr writes");
assert.equal(comboDe(tecla("ArrowUp", "ArrowUp", "a")), "Alt+ArrowUp");
assert.equal(comboDe(tecla("Control", "ControlLeft", "c")), "");

// Each shortcut is of one action only, and the text does not need it.
for (const a of ACCIONES) for (const c of (a.atajo as string).split(" ").filter(Boolean)) assert.equal(choque(a.id, c, {}), null, `${a.id}: ${c}`);
assert.equal(new Set(ACCIONES.map((a) => a.id)).size, ACCIONES.length);

assert.equal(accionDe("Ctrl+Shift+S", {}, "app"), "guardarComo");
assert.equal(accionDe("Ctrl+Shift+S", {}, "editor"), undefined, "the strikethrough no longer has it");
assert.equal(accionDe("Ctrl+Shift+Z", {}, "editor"), "rehacer", "the second way");
assert.equal(accionDe("Ctrl+B", { negrita: "Ctrl+J" }, "editor"), undefined);
assert.equal(accionDe("Ctrl+J", { negrita: "Ctrl+J" }, "editor"), "negrita");
assert.equal(accionDe("", { negrita: "" }, "editor"), undefined);
assert.equal(atajoDe("rehacer", {}), "Ctrl+Y");
assert.equal(atajoDe("negrita", { negrita: "" }), "");

const usa = (id: Parameters<typeof choque>[0], c: string, cambios = {}) => { const x = choque(id, c, cambios); return x && (x.tipo === "usado" ? x.por.id : x.tipo); };
assert.equal(usa("negrita", "Ctrl+S"), "guardar");
assert.equal(usa("guardar", "Ctrl+B"), "negrita");
assert.equal(usa("guardar", "Ctrl+B", { negrita: "Ctrl+J" }), null, "it is free now");
assert.equal(usa("negrita", "F2"), null, "the tree and the text never have the focus together");
for (const c of ["Ctrl+C", "Ctrl+Shift+V", "A", "Shift+A", "Enter", "Escape", "Tab", "Space"]) assert.equal(usa("negrita", c), "reservado", c);
assert.equal(usa("negrita", "F5"), null);
assert.equal(verAtajo("Ctrl+Shift+S"), "Ctrl+Mayús+S");
assert.equal(verAtajo("Alt+ArrowUp", false), "Alt+↑");
assert.equal(verAtajo("Ctrl+Shift+S", false, true), "⌘⇧S");
console.log("atajos ok");
