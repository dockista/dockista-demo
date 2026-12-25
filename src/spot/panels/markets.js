import { spark } from '../../shell/canvas.js'
import { arrowKeys, attr, flash, h, list, segmented, text } from '../../shell/dom.js'
import { num, percent, short, tone } from '../../shell/format.js'
import { icon } from '../../shell/icons.js'
import { live, market } from '../desk.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @import { Coin } from '../market.js' */
/** @typedef {{ query: string, only: string, sort: string, favourites: string[] }} State */

/** @type {Record<string, (a: Coin, b: Coin) => number>} */
const SORT = {
  Volume: (a, b) => b.volume - a.volume,
  Change: (a, b) => b.last / b.open - a.last / a.open,
  Name: (a, b) => a.symbol.localeCompare(b.symbol),
}

/** @type {PanelFactory} */
export default function markets(el, node, api) {
  /** Kept in the layout, so it goes along when the panel moves to another window. @type {State} */
  let state = { query: '', only: 'All', sort: 'Volume', favourites: ['BTC', 'ETH', 'SOL', 'LINK'], ...(/** @type {Partial<State>} */ (node.panelState)) }
  /** @param {Partial<State>} change */
  const set = (change) => { state = { ...state, ...change }; api.setState(state); draw() }

  const query = h('input.input', { type: 'search', placeholder: 'Filter', 'aria-label': 'Filter markets', oninput: () => set({ query: query.value }) })
  const only = segmented({ label: 'Show', options: ['All', 'Favourites'], value: state.only, onChange: (value) => set({ only: value }) })
  const sort = h('select.select', { 'aria-label': 'Sort by', onchange: () => set({ sort: sort.value }) }, ...Object.keys(SORT).map((name) => h('option', { value: name }, name)))
  const rows = h('ul.markets', { 'aria-label': 'Markets' })
  const empty = h('p.empty', {}, '')
  const show = list(rows, row, (/** @type {Coin} */ coin) => coin.symbol)
  arrowKeys(rows, '.market')
  el.append(h('div.panel', {}, h('div.panel-head.markets__head', {}, query, sort, only.el), h('div.scroll', {}, rows, empty)))

  /** @param {Coin} coin */
  function row({ symbol, name, digits }) {
    const star = h('button.star', { type: 'button', 'aria-label': `${name} is a favourite`, onclick: () => {
      const { favourites } = state
      set({ favourites: favourites.includes(symbol) ? favourites.filter((s) => s !== symbol) : [...favourites, symbol] })
    } }, icon('star', 14))
    const price = h('span')
    const change = h('small')
    const volume = h('span.market__volume.num.muted')
    const line = spark(() => {
      const { trail, last, open } = market.get(symbol)
      return { values: trail, tone: tone(last - open) }
    })
    const button = h('button.market', { type: 'button', onclick: () => market.select(symbol) },
      h('span.market__name', {}, h('strong', {}, symbol), h('small', {}, name)),
      h('span.market__spark', {}, line.el), volume,
      h('span.market__price.num', {}, price, change))
    let last = 0
    return {
      el: h('li', {}, star, button),
      /** @param {Coin} coin */
      update(coin) {
        const selected = market.selected().symbol === symbol
        attr(star, 'aria-pressed', state.favourites.includes(symbol))
        attr(button, 'aria-current', selected)
        if (selected) rows.querySelectorAll('.market').forEach((other) => attr(/** @type {HTMLElement} */ (other), 'tabindex', other === button ? 0 : -1))
        if (coin.last === last) return
        if (last) flash(price, coin.last > last)
        last = coin.last
        text(price, num(last, digits))
        text(change, percent(last / coin.open - 1))
        change.className = tone(last - coin.open)
        text(volume, `$${short(coin.volume)}`)
        line.paint()
      },
    }
  }

  function draw() {
    const words = state.query.trim().toLowerCase()
    const found = market.coins()
      .filter((c) => (state.only === 'All' || state.favourites.includes(c.symbol)) && `${c.symbol} ${c.name}`.toLowerCase().includes(words))
      .sort(SORT[state.sort])
    show(found)
    if (document.activeElement !== query) query.value = state.query
    sort.value = state.sort
    only.set(state.only)
    // Without the selected one in the list, the first is where Tab stops.
    if (found.length && !rows.querySelector('.market[tabindex="0"]')) rows.querySelector('.market')?.setAttribute('tabindex', '0')
    empty.hidden = found.length > 0
    text(empty, words ? `No market matches “${state.query.trim()}”.` : 'Mark a market with the star to find it here.')
  }

  return live(draw, { update(next) { state = { ...state, .../** @type {Partial<State>} */ (next.panelState) }; draw() } })
}
