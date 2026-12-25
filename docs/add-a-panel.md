# Add a panel or a desk

## A panel

1. Write it, one file per panel:

```js
// src/spot/panels/spread.js
import { h, text } from '../../shell/dom.js'
import { num } from '../../shell/format.js'
import { live, market } from '../desk.js'

/** @type {import('@dockista/dom').PanelFactory} */
export default function spread(el) {
  const value = h('div.empty')
  el.append(value)
  // Runs with every step of the market, but only while somebody can see the panel.
  return live(() => text(value, num(market.selected().last)))
}
```

2. Give it a title and an icon in `PANELS` in `src/spot/desk.js`: `spread: { title: 'Spread', icon: 'line' },`
3. Import it in `src/spot/main.js` and add it to `panels`.

It is in the menu behind every + now. To show it from the start, put its name into a `stack([...])` of a workspace in
`desk.js`. A workspace you have changed is stored in the browser: press the reset button in the toolbar to see the new one.

**What the user types belongs to the layout.** `api.setState(...)`, the third argument of a panel, keeps what the user has set in the layout, so it is saved and goes along into another
window. See `src/spot/panels/ticket.js`.

## A desk

The page has one desk. For another one, copy `index.html` and `src/spot`, change the `id` in `desk.js`, and update the hash
of the import map, which `npm test` prints.

## Colours

`theme.css` sets the same variables for light and dark. `src/shell/shell.css` hands them on to dockista. Text needs a
contrast of 4.5 to 1, also `--text-2` and `--text-3` on `--card`, and green and red never stand alone: there is always a
sign, a word or an arrow.
