import { arrowKeys, attr, h, text } from '../../shell/dom.js'
import { num, short } from '../../shell/format.js'
import { live, market } from '../desk.js'
import { groupLevels } from '../math.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @import { Level } from '../math.js' */

const ROW = 20
const STEPS = [1, 10, 50, 100]

/** @type {PanelFactory} */
export default function book(el, node, api) {
  let step = /** @type {{ step?: number } | undefined} */ (node.panelState)?.step ?? 10
  const group = h('select.select', { 'aria-label': 'Group prices by', onchange: () => api.setState({ step: Number(group.value) }) }, ...STEPS.map((s) => h('option', { value: s })))
  const asks = h('div.book__asks')
  const bids = h('div.book__bids')
  const last = h('strong')
  const spread = h('span.muted')
  const unit = h('span')
  const share = h('i')
  const [bidShare, askShare] = [h('span.up'), h('span.down')]
  const balance = h('div.book__balance', { role: 'img' }, bidShare, share, askShare)
  const sides = h('div.book__sides', { role: 'group', 'aria-label': 'Prices. Press one to use it in the order entry.' }, asks, h('div.book__mid', {}, last, spread), bids)
  arrowKeys(sides, '.book__row')
  el.append(h('div.panel.book', {},
    h('div.panel-head', {}, h('span.muted', {}, 'Group by'), group),
    h('div.book__row.book__head', {}, h('span', {}, 'Price'), unit, h('span', {}, 'Total')), sides, balance))

  /** @param {'up' | 'down'} side */
  const row = (side) => {
    const cells = [h(`span.${side}`), h('span'), h('span.muted')]
    let price = 0
    const button = h('button.book__row', { type: 'button', tabindex: -1, 'data-side': side, onclick: () => market.pick(price) }, ...cells)
    return {
      el: button,
      /** @param {Level} level @param {number} most @param {number} digits @param {number} places @param {boolean} own */
      update(level, most, digits, places, own) {
        price = level.price
        text(cells[0], num(price, digits))
        text(cells[1], num(level.size, places))
        text(cells[2], level.total >= 1e6 ? short(level.total, 2, 2) : num(level.total, Math.max(0, places - 1)))
        attr(button, '--depth', (level.total / most).toFixed(3))
        attr(button, 'data-own', own)
        attr(button, 'title', own ? 'You have an order here' : null)
      },
    }
  }
  /** As many rows as fit, half of them for each side. */
  let rows = { up: [row('up')], down: [row('down')] }
  /** @param {number} count */
  function resize(count) {
    if (rows.up.length === count) return
    rows = { up: Array.from({ length: count }, () => row('up')), down: Array.from({ length: count }, () => row('down')) }
    bids.replaceChildren(...rows.up.map((r) => r.el))
    asks.replaceChildren(...rows.down.map((r) => r.el).reverse())
    attr(rows.up[0].el, 'tabindex', 0)
  }

  function draw() {
    resize(Math.max(1, Math.floor(asks.clientHeight / ROW)))
    const coin = market.selected()
    const raw = market.book(coin.symbol)
    const size = step * 10 ** -coin.digits
    const digits = Math.max(0, coin.digits - Math.floor(Math.log10(step)))
    // The dearer a coin, the smaller the amounts. One number of digits for the whole column.
    const places = Math.max(0, Math.min(3, Math.ceil(Math.log10(coin.last))))
    STEPS.forEach((s, i) => text(group.options[i], num(s * 10 ** -coin.digits, Math.max(0, coin.digits - Math.floor(Math.log10(s))))))
    group.value = String(step)
    const own = market.orders().filter((o) => o.symbol === coin.symbol && market.isOpen(o))
    const grouped = { up: groupLevels(raw.bids, size, 'buy').slice(0, rows.up.length), down: groupLevels(raw.asks, size, 'sell').slice(0, rows.up.length) }
    const totals = [grouped.up, grouped.down].map((levels) => levels[levels.length - 1].total)
    for (const side of /** @type {const} */ (['up', 'down'])) {
      rows[side].forEach((r, i) => {
        const level = grouped[side][i]
        r.el.hidden = !level
        if (level) r.update(level, Math.max(...totals), digits, places, own.some((o) => (side === 'up' ? o.side === 'buy' : o.side === 'sell') && (side === 'up' ? o.price >= level.price && o.price < level.price + size : o.price <= level.price && o.price > level.price - size)))
      })
    }
    const isUp = coin.last >= coin.previous
    text(last, `${isUp ? '↑' : '↓'} ${num(coin.last, coin.digits)}`)
    last.className = isUp ? 'up' : 'down'
    text(spread, `Spread ${num(raw.asks[0].price - raw.bids[0].price, coin.digits)}`)
    text(unit, `Size ${coin.symbol}`)
    const part = totals[0] / (totals[0] + totals[1])
    text(bidShare, `${num(part * 100, 0)} %`)
    text(askShare, `${num(100 - Math.round(part * 100), 0)} %`)
    attr(share, '--share', part.toFixed(3))
    attr(balance, 'aria-label', `${num(part * 100, 0)} percent of the volume shown are bids`)
  }

  return live(draw, {
    onResize: draw,
    update(next) { step = /** @type {{ step?: number } | undefined} */ (next.panelState)?.step ?? 10; draw() },
  })
}
