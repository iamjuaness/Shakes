// Runs a regular expression of the user outside the window: a slow one can be stopped (EDI-14). `aparte.ts` starts it.
import { coincidencias } from "./tree.ts";

onmessage = ({ data: { n, book, q, o } }) => postMessage({ n, lista: coincidencias(book, q, o).map(({ scene, ...c }) => ({ ...c, id: scene.id })) });
