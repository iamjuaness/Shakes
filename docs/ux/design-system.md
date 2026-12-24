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
| `src/styles/base.css` | HTML elements, focus, reduced motion, high contrast |
| `src/styles/components.css` | Buttons, tabs, menus, dialogs, page header, states, chips |
| `src/styles/shell.css` | Top bar, tree, status bar, command palette, tour, small windows |
| `src/styles/editor.css` | The page, the format bar, the marks of the revision, the split and continuous views |
| `src/styles/modules.css` | What only one module uses |
| `src/styles/start.css` | Start screen |

`src/styles/tokens.test.ts` fails in these cases:

- A stylesheet other than `tokens.css` has a literal colour, layer or font size.
- A stylesheet reads a variable that does not exist.
- A theme has a text and a background below 4.5:1.

## Tokens

- **Surfaces:** `--bg` is the page. `--panel` is the frame around it. `--surface` is what floats or takes input.
- **Meaning:** `--success`, `--warning`, `--danger` and `--info`. Each one has a `-soft` version for backgrounds.
- **Type:** `--font-ui` for the interface, `--font-title` for titles and `--font-prose` for the manuscript. The writer selects the last one.
- **Spaces:** `--s1` to `--s6`. They change with the density.
- **Control:** `--control` is the height of buttons and fields. It is 44 px or more on a touch screen.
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
| `Empty`, `Loading` | A place with no content, and work in progress |

Before a loss of data, call `confirmAsk` with the name of the action as the second argument. The button shows that name, and the focus starts on «Cancel».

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
4. Read the messages. The script reports a page wider than the window, a control without a name and a button below 24 px.
5. Look at each contact sheet, `sheet-*.png`.
6. Run `node scripts/e2e.mjs INT` for the keyboard, the focus and the reduced motion.
