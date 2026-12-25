import { attr, h, list, segmented } from '../../shell/dom.js'
import { clock, num, short } from '../../shell/format.js'
import { live, market } from '../desk.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @import { Trade } from '../market.js' */

/** Smallest value of a trade in USD. */
const SIZES = { All: 0, '> 10K': 1e4, '> 100K': 1e5 }
/** @typedef {keyof typeof SIZES} Size */

/** @type {PanelFactory} */
export default function trades(el, node, api) {
  /** @returns {Size} */
  const read = (/** @type {unknown} */ state) => /** @type {{ size?: Size } | undefined} */ (state)?.size ?? 'All'
  let size = read(node.panelState)
  const sizes = segmented({ label: 'Smallest trade in USD', options: Object.keys(SIZES), value: size, onChange: (value) => api.setState({ size: value }) })
  const rows = h('div.tape', { role: 'list', 'aria-label': 'Trades, newest first' })
  const empty = h('p.empty', {}, 'No trade of this size yet.')

  const show = list(rows, (/** @type {Trade} */ { time, price, size: amount, side }) => {
    const { digits } = market.selected()
    const value = price * amount
    return { el: h(value >= 1e5 ? 'div.tape__row.tape__row--large' : 'div.tape__row', { role: 'listitem' },
      h('span', { class: side === 'buy' ? 'up' : 'down', title: side === 'buy' ? 'Bought' : 'Sold' }, `${side === 'buy' ? '↑' : '↓'} ${num(price, digits)}`),
      h('span', {}, `$${value < 1000 ? num(value, 0) : short(value, 1, 1)}`),
      h('span.muted', {}, clock(time))) }
  }, (trade) => trade.id)

  el.append(h('div.panel.book', {}, h('div.panel-head', {}, h('span.muted', {}, 'Show'), sizes.el), h('div.tape__row.book__head', {}, h('span', {}, 'Price'), h('span', {}, 'Value'), h('span', {}, 'Time')), h('div.scroll', { tabindex: 0, role: 'group', 'aria-label': 'Trades' }, rows, empty)))

  function draw() {
    const { symbol } = market.selected()
    const found = market.trades(symbol).filter((t) => t.price * t.size >= SIZES[size]).slice(0, 80)
    show(found)
    empty.hidden = found.length > 0
    sizes.set(size)
    attr(rows, 'aria-label', `Trades in ${symbol}, newest first`)
  }
  return live(draw, { update(next) { size = read(next.panelState); draw() } })
}
