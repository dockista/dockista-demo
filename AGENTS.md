# For AI agents

A showcase desk (Crypto) for the docking library [dockista](https://github.com/dockista/dockista), in plain JavaScript. People
copy this code, so it has to be a good example.

## Commands

```bash
npm install
npm run dev   # http://localhost:5173
npm test      # node --test, no browser
```

## Map

| Path | What |
| --- | --- |
| `src/spot/desk.js` | panels, icons, workspaces and the shared data of the desk. Start here |
| `src/spot/panels` | one file per panel |
| `src/spot/theme.css` | its colours, light and dark |
| `src/shell` | the frame of every desk: windows, workspaces, theme, undo, toolbar, building blocks |
| `tests` | tests of the data |
| `docs` | [how it is built](docs/architecture.md), [add a panel](docs/add-a-panel.md), [put it online](docs/deploy.md) |

## Rules

- **No new dependencies.** No library for charts, icons, dates, state or styles. Draw charts on the canvas of `src/shell`.
- Data is simulated and invented. No real persons, no copied design.
- Data modules know neither the framework nor the DOM, and are tested with `node --test`.
- Every colour comes from a variable in `theme.css`, never a value in a panel. Look at light and dark.
- Contrast at least 4.5 to 1. Colour never says something alone. No text below 11px, numbers right aligned with tabular figures.
- What the user types goes into the panel state, not into a variable, or it is lost when the panel moves to a window.
- A panel has to look right at 260px width and in a large window.
- Interface texts are English, short and in sentence case.
- Strict Content Security Policy: no inline scripts or styles, no `innerHTML`. After a change of the import map put the new hash into `index.html`,
  `npm test` prints it.
- Types are JSDoc.

## Traps

- A changed workspace does not show up if the browser has a saved one. Press reset in the toolbar, or clear `dockista-demo:*` in localStorage.
- The code runs again in every popped-out window. Start timers and connections only in `createData`, which runs in the main window.
- dockista calls its listeners in the next frame. `engine.flush()` does it now.
- `addPanel` and other commands from code cannot be undone by the user unless they carry `origin: 'user'`.

## dockista

The API is in the READMEs of the packages: [core](https://github.com/dockista/dockista/blob/main/packages/core/README.md),
[dom](https://github.com/dockista/dockista/blob/main/packages/dom/README.md),
[popout](https://github.com/dockista/dockista/blob/main/packages/popout/README.md). The types in `node_modules/@dockista/*/dist` have
comments on every option.
