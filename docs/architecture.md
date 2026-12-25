# How it is built

```
index.html          the import map, the security policy and nothing else
src/shell/          the frame: windows, workspaces, theme, undo, toolbar, and a few DOM helpers
src/spot/           the desk: data (tested), theme.css with the colours, one file per panel
scripts/serve.mjs   a small static server for development
```

A panel is a function that gets an element and returns a handle. This one is complete:

```js
import { h, text } from '../../shell/dom.js'
import { live, market } from '../desk.js'

export default function lastPrice(el, node, api) {
  const price = h('strong')
  el.append(price)
  // Runs with every step of the market, but only while somebody can see the panel.
  return live(() => text(price, String(market.selected().last)))
}
```

Give it a title in `src/spot/desk.js`, add it to the list in `src/spot/main.js`, and it can be docked.
`api.setState()` keeps what the user has set in the layout, so it moves along into another window.

The code has JSDoc types, and your editor checks them against those of dockista.

## The shell

| File in `src/shell` | What it does |
| --- | --- |
| `shell.js` | windows, workspaces, theme, undo |
| `toolbar.js` | the bar above the layout |
| `dom.js` | `h` creates elements, `text`, `attr` and `list` change only what is different |
| `canvas.js` | a sharp canvas that follows size and theme |
| `shell.css` | the look |

`createShell` creates the engine, the renderer with all optional features, and undo. It saves each workspace as the user
leaves it, under `dockista-demo:<desk>` in localStorage. Only what the user did is saved and can be undone, not what
the code did.

## Windows

The pop-out button opens the same page in a new window, so the code runs once in each. `shell.isChild` says which one it
is. A popped-out window has no toolbar, shows only its panels, and takes the data of the window that opened it:
all windows show the same prices.

## Data

The data of a desk is plain JavaScript with a `subscribe` function, without a framework and without the DOM. That is why
`node --test` can test it, and why several windows can share it. Random numbers have a fixed seed, so the first picture is
the same after every reload.

To connect real data, replace `createData` in `desk.js`. The panels only know the functions of that object.

## Content Security Policy

The page runs with a strict policy: no inline scripts or styles, no other hosts, and with Trusted Types,
which forbid turning text into HTML. dockista and all panels only create elements.

The import map has to be inline, so the policy allows it by its hash. If you change the map, `npm test`
prints the new hash. Send the policy as an HTTP header if you can, then you can add `frame-ancestors`.

## From a CDN

The page also works without `npm install`:

1. Change the import map in `index.html`. All packages must have the same version.

   ```json
   {
     "imports": {
       "@dockista/core": "https://cdn.jsdelivr.net/npm/@dockista/core@0.1.0/dist/index.js",
       "@dockista/core/internal": "https://cdn.jsdelivr.net/npm/@dockista/core@0.1.0/dist/internal.js",
       "@dockista/dom": "https://cdn.jsdelivr.net/npm/@dockista/dom@0.1.0/dist/index.js",
       "@dockista/popout": "https://cdn.jsdelivr.net/npm/@dockista/popout@0.1.0/dist/index.js"
     }
   }
   ```

2. Load the style sheet from `https://cdn.jsdelivr.net/npm/@dockista/dom@0.1.0/dist/base.css`.
3. In the policy, add `https://cdn.jsdelivr.net` to `script-src` and `style-src`, and the new hash.
