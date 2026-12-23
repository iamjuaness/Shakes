# How to make a tool

A tool is a part of Shakes that the user can turn on and off. All the tools are in this repository. Shakes does not run code from other sources.

Caution: do not change the `id` or the `clave` of a tool that is in a release. The projects of the users have their data under that name.

## Files

| File | Contents |
|---|---|
| `plugins/herramientas/<id>/manifiesto.ts` | What the tool is: name, workspace, types of work and permissions |
| `plugins/herramientas/<id>/index.tsx` | What the tool does, as the default export |
| `src/toolIcons.ts` | The icon of the tool |
| `src/progreso.ts` | `GRUPOS`: the group of the tool in the menu Herramientas |

The app has all the manifests from the start. It loads the code of a tool when the tool is on.

## Steps

1. Make the folder `plugins/herramientas/<id>/`.
2. Write `manifiesto.ts`.
3. Write `index.tsx`.
4. Add the icon to `src/toolIcons.ts`.
5. If the tool has a panel or an action, add its `id` to a group in `src/progreso.ts`.
6. If the tool has actions, add the English text of each one to `toolEn` in `src/i18n.ts`.
7. Run `npx tsc --noEmit`.
8. Run `node scripts/test.mjs`.

## The manifest

| Field | Meaning |
|---|---|
| `api` | The version of the contract. Today it is `1`. |
| `id` | The name of the folder |
| `version` | The version of the tool. The record of failures shows it. |
| `zona` | The workspace that shows the tool: `planificar`, `escribir`, `editar` or `publicar` |
| `nombre`, `descripcion` | The texts in Spanish and in English |
| `formatos` | The types of work that the tool serves. Without this field, it serves all of them. |
| `permisos` | What the tool can use |
| `clave` | The name of its data in `project.ext`, if it is not the `id` |

`tsc` fails if a manifest does not have the correct type. `manifiestos.test.ts` fails if the code uses a permission that the manifest does not have.

## The permissions

| Permission | What the tool gets |
|---|---|
| `leer` | `project`, `scope`, `cards` and `current` |
| `texto` | `setTexto`: it changes the manuscript and the versions |
| `fichas` | `addCard` and `patchCard` |
| `datos` | `setDatos`: it changes only `project.ext[clave]` |
| `red` | The tool asks a server. It never sends the text of the user. |
| `archivos` | The tool reads or writes a file that the user chooses |

A function without its permission throws an error. This is a limit against our own errors. It is not a barrier against hostile code.

## Example

This tool counts the long sentences of each chapter. It keeps the limit in its own data.

`plugins/herramientas/frases-largas/manifiesto.ts`

```ts
import type { Manifiesto } from "../types.ts";

export default {
  api: 1,
  id: "frases-largas",
  version: "1.0.0",
  zona: "editar",
  nombre: { es: "Frases largas", en: "Long sentences" },
  descripcion: { es: "Cuenta las frases largas de cada capítulo.", en: "Counts the long sentences of each chapter." },
  permisos: ["leer", "datos"],
} satisfies Manifiesto;
```

`plugins/herramientas/frases-largas/index.tsx`

```tsx
import { L } from "../../../src/comun/idioma";
import { plainText, scenes } from "../../../src/tree";
import type { ToolHost, ToolPlugin } from "../types";

const cuantas = (texto: string, limite: number) => texto.split(/[.!?…]+/).filter((f) => f.trim().split(/\s+/).length > limite).length;

function Panel({ host }: { host: ToolHost }) {
  const limite: number = host.project.ext?.["frases-largas"]?.limite ?? 40;
  return (
    <div className="panel">
      <label>{L("Palabras por frase", "Words per sentence")}
        <input type="number" min={5} value={limite} onChange={(e) => host.setDatos(() => ({ limite: Number(e.target.value) || 40 }))} />
      </label>
      <ul className="versions">
        {scenes(host.scope).map(({ scene }) => (
          <li key={scene.id}><button className="link" onClick={() => host.openScene(scene.id)}>{scene.title}</button> {cuantas(plainText(scene), limite)}</li>
        ))}
      </ul>
    </div>
  );
}

export default { Panel } satisfies ToolPlugin;
```

`manifiestos.test.ts` compiles this example. If the contract changes, the test fails until this page is up to date.

## Failures

- An error in a panel or an overlay stops only that part. The user sees «Reintentar» and «Apagar».
- An error in a mark or a shortcut of the editor does not stop the text.
- After two errors in one session, the tool goes off alone. Its data stay in the project.
- The record in Ajustes › Recuperación has the `id` and the version of the tool.

## How to retire a tool

Caution: do not delete the old data in the same version that converts them.

1. Convert the data to their new place when the project opens.
2. Move the old data to `ext.legado[clave]`.
3. Write the date in `ext.migrado[clave]`.
4. Add a test with an old project.
5. Delete the folder, the icon and the group of the tool.

`absorberTramas` in `src/relato.ts` is an example.
