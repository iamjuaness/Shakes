# Accessibility test

`node scripts/e2e.mjs INT` checks the keyboard, the visible focus and the reduced motion. `src/styles/tokens.test.ts` checks the contrast.
A person must do the tests on this page, because a machine cannot judge what a screen reader says.

Status on 2026-12-21: nobody has done these tests for version 3.0.

## Preparation

1. Windows: install NVDA and open Shakes on the desktop.
2. macOS: press Cmd+F5 to start VoiceOver, and open Shakes.
3. Create a project with two chapters and one character.
4. Do not use the mouse.

## Routes

| No. | Route | Correct result |
|---|---|---|
| 1 | Press Tab from the top of the window. | The first stop is «Skip to the text». Each mode, menu and button says its name. |
| 2 | Open the File menu with the down arrow. Go through it. Press Escape. | The reader says «expanded» and each command. The focus goes back to the menu. |
| 3 | Go to the modes. Press the right arrow. | The reader says the name of the mode, «selected» and its position. |
| 4 | Go to the tree. Use the arrows, F2, Delete and Ctrl+Z. | The reader says the level and the title. It says where the deleted chapter goes. |
| 5 | Press Ctrl+K. Write «cards». Press Enter. | The reader says the number of results and the selected command. The focus goes to the new page. |
| 6 | Write a sentence with a spelling mistake. | The reader says the text while you write. |
| 7 | Press Ctrl+S. | The reader says that the file is saved. |
| 8 | Empty the trash. | The reader says the question. The focus is on «Cancel». |
| 9 | Open Settings. Change the density and the size of the interface. | The reader says the option and its state. |
| 10 | Turn on the high contrast of Windows. Repeat routes 1 and 5. | You can see the focus, the selected tab and the borders of the buttons. |

## Known limits

- The marks of the revision and of the spelling checker are visual. A screen reader does not say them. The «Changes» and «Editing desk» pages list the same findings as text.
