# Design system

This document tells you how to build a screen of Shakes. [interface-audit.md](interface-audit.md) gives the reasons.

## Principles

1. The page comes first. Controls and panels go around the text, not over it.
2. One accent colour marks the current place and the main action. A screen has one main action.
3. A border or a space separates two groups. A shadow is only for what floats: menus, dialogs and drawers.
4. A card never contains another card.
5. Colour never gives a message alone. A text or an icon goes with it.
6. The base is common. A module keeps its own layout when its content needs it, such as the corkboard, the map or the calendar.

## Files

| File | Content |
|---|---|
| `src/styles/tokens.css` | Colours, type, spaces, radii, shadows, motion, layers. The only file with literal values. |
| `src/styles/base.css` | HTML elements and focus |
| `src/styles/components.css` | Buttons, tabs, menus, dialogs, page header, states, chips |
| `src/styles/shell.css` | Top bar, tree, status bar, command palette, tour, small windows |
| `src/styles/editor.css` | The page, the format bar, the marks of the revision, the split and continuous views |
| `src/styles/modules.css` | What only one module uses |
| `src/styles/start.css` | Start screen |
| `src/styles/system.css` | What the system asks for: reduced motion, high contrast, touch screen. It is the last file. |

`src/styles/tokens.test.ts` fails in these cases:

- A stylesheet other than `tokens.css` has a literal colour, layer or font size.
- A stylesheet reads a variable that does not exist.
- A theme has a text and a background below 4.5:1. The words of the maps and of the plots are part of this test.

## Tokens

- **Surfaces:** `--bg` is the page. `--panel` is the frame around it. `--surface` is what floats or takes input.
- **Meaning:** `--success`, `--warning`, `--danger` and `--info`. Each one has a `-soft` version for backgrounds.
- **Type:** `--font-ui` for the interface, `--font-title` for titles and `--font-prose` for the manuscript. The writer selects the last one.
- **Spaces:** `--s1` to `--s6`. They change with the density.
- **Target:** `--target` is the smallest size of what the writer presses. It is 24 px, and 44 px on a touch screen. It does not follow the size of the interface.
- **Control:** `--control` is the height of buttons and fields. It is never less than `--target`.
- **High contrast:** in `forced-colors`, `tokens.css` gives the colours of the system to the tokens. A state that is only a background needs a line in `system.css`.
- **Layers:** `--z-sticky` to `--z-skip`. A `<dialog>` is above all of them.

A theme plugin can replace only the variables in `THEME_VARS` (`src/plugins.ts`). The other variables derive from them.

## Components

| Component | Use it for |
|---|---|
| `Icon` | Each icon of the interface. Do not use emoji or text glyphs as icons. |
| `Tabs` | Navigation (`tabs`), sections of a view (`seg`) and a choice between two or three options (`segmented`) |
| `Menu`, `Submenu` | Menus of the top bar |
| `Modal` | A window over the page. It keeps the focus inside and gives it back. |
| `ask`, `confirmAsk`, `choose` | Questions to the writer. They wait in a queue. |
| `PageHeader` | The path, title, description and actions of a module |
| `SceneHead` | The title, status and mentions of a chapter, on the page |
| `Empty` | A place with no content. Give it the action that fills the place, if there is one. |
| `Loading`, `Progress` | Work in progress. Use `Progress` when you know how much is done. |
| `Failure` | A fault, with the button «Try again». A screen reader says it at once. |

Before a loss of data, call `confirmAsk` with the name of the action as the second argument. The button shows that name, and the focus starts on «Cancel».
The question names what goes away and says how to get it back. If there is no way back, the question says so.

## Keyboard

`src/ui/keyboard.ts` has the parts that the browser does not know:

- `pressable(label, run, stop)` makes a button of an element in an SVG drawing. Only one element of the drawing has `stop`.
- `moveInDrawing` goes in `onKeyDown` of the `<svg>`. An arrow goes to the nearest button in that direction.
- `useFocusBack(ref)` is for a side panel. When the panel closes, the focus goes back to its origin.

`Modal` and `Menu` give the focus back without help. A colour from `COLORES` needs `tinta` before you use it for words (`src/comun/lienzo.tsx`).

A tool plugin uses the same components. Import them from `../../../src/ui/`. The guide for tools is `docs/plugins-oficiales.md`.

## Settings of the writer

| Setting | Effect |
|---|---|
| Density | Comfortable, default or compact. It changes the spaces and the height of the controls. |
| Size of the interface | It changes the text, the buttons and the icons. |
| Text size and width | They change only the manuscript. |

## Window widths

| Width | Change |
|---|---|
| 1180 px or less | The command palette button shows only its icon |
| 1000 px or less | The modes move to a second row. The search and context panels open over the page. |
| 760 px or less | The tree becomes a drawer. The strips of the tools go one under the other. |

## Check a change

1. Build the application: `npx vite build --outDir <folder>`.
2. Set the variable `DIST` to that folder.
3. Run `node scripts/screenshots.mjs <captures> light 1400x900`. Use `dark`, `375x760` and `820x1000` for the other cases.
4. Read the messages. The script reports these faults:
   - a page wider or higher than the window
   - a control without a name, or an identifier in two elements
   - a target below 24 px, or below 44 px on a touch screen
   - a text below 4.5:1 on the background that is behind it
   - an element that only the mouse can press
5. Run it again with `ESCALA=0.8`, `ESCALA=1.5` and `FORCED=1`. The first two change the size of the interface. The last one turns on the high contrast.
6. Look at each contact sheet, `sheet-*.png`.
7. Run `node scripts/e2e.mjs INT` for the keyboard, the focus and the reduced motion.
