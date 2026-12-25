# dockista demo without a framework

A crypto spot terminal built with [dockista](https://github.com/dockista/dockista) and plain JavaScript: no framework and no build step. All
data is simulated in the browser.

**[Try it in the browser](https://dockista.github.io/dockista-demo/)** · [Run it](#run-it) · [What to try](#what-to-try) · [Documentation](docs/README.md) · [dockista](https://github.com/dockista/dockista)

[![CI](https://github.com/dockista/dockista-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/dockista/dockista-demo/actions/workflows/ci.yml)

[![Crypto: markets, candles, order book, trades and order entry](public/spot.webp)](https://dockista.github.io/dockista-demo/)

## Run it

```bash
npm install
npm run dev   # http://localhost:5173
npm test
```

You need Node.js 22.18 or newer.

## What to try

- Select a coin in the markets, the balances or the funding rates. Every other panel follows.
- Press a price in the order book or the depth chart. It goes to the order entry.
- Drag a tab: onto a field of the compass, between two tabs, onto a splitter, or with Shift to let it float.
- Pop a panel out into a browser window. It keeps its prices and what you have typed.
- Switch between the workspaces Spot, Depth, Portfolio and Focus. Each one remembers how you left it.
- Ctrl+K finds a panel, Ctrl+F7 docks the current one with the arrow keys.

## Use it for your own app

1. Copy `src/shell`. It wires everything dockista can do: windows, workspaces, theme, undo, search, menus.
2. Write a `desk` with your panels and layouts, as in `src/spot/desk.js`.
3. Set your colours in a `theme.css`.

[Add a panel or a desk](docs/add-a-panel.md) shows each step. Working with an AI agent? It finds what it needs in
[AGENTS.md](AGENTS.md).

Besides dockista there are no runtime dependencies: the charts are drawn on a canvas, the icons are
paths, and the fonts are those of the system.

## License

[MIT](LICENSE)
