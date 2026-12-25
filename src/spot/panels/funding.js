import { createCanvas } from '../../shell/canvas.js'
import { attr, h, list, text } from '../../shell/dom.js'
import { percent, tone } from '../../shell/format.js'
import { live, market } from '../desk.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @typedef {{ symbol: string, past: readonly number[] }} Rate */

/** @type {PanelFactory} */
export default function funding(el) {
  const left = h('strong.mono')
  const body = h('tbody')
  const show = list(body, (/** @type {Rate} */ { symbol }) => {
    const [rate, year] = [h('td.num'), h('td.num.muted.wide-1')]
    /** @type {readonly number[]} */
    let past = []
    // Above the line longs pay shorts, below it is the other way round.
    const bars = createCanvas(({ ctx, width, height, color }) => {
      const most = Math.max(...past.map(Math.abs), 1e-4)
      const step = width / past.length
      const middle = height / 2
      ctx.fillStyle = color('line-strong')
      ctx.fillRect(0, Math.round(middle), width, 1)
      past.forEach((value, i) => {
        const size = Math.max(1, (Math.abs(value) / most) * (middle - 1))
        ctx.globalAlpha = i === past.length - 1 ? 1 : 0.55
        ctx.fillStyle = color(tone(value))
        ctx.fillRect(Math.round(i * step), value < 0 ? middle + 1 : middle - size, Math.max(1, Math.floor(step) - 1), size)
      })
    }, { label: `${symbol}, last seven days` })
    const row = h('tr', {}, h('td', {}, h('button.link', { type: 'button', title: `Show ${symbol}`, onclick: () => market.select(symbol) }, symbol)), rate, year, h('td.funding__bars', {}, bars.el))
    return {
      el: row,
      update(/** @type {Rate} */ item) {
        past = item.past
        const now = past[past.length - 1]
        text(rate, percent(now, 4))
        rate.className = `num ${tone(now)}`
        text(year, percent(now * 3 * 365, 1))
        attr(row, 'aria-current', market.selected().symbol === symbol)
        bars.paint()
      },
    }
  }, (item) => item.symbol)
  el.append(h('div.panel', {},
    h('div.panel-head', {}, h('span.muted', {}, 'Next payment in'), left),
    h('div.scroll', {}, h('table.data', {}, h('thead', {}, h('tr', {},
      h('th', { scope: 'col' }, 'Perpetual'), h('th.num', { scope: 'col' }, '8 h rate'), h('th.num.wide-1', { scope: 'col' }, 'Per year'), h('th', { scope: 'col' }, '7 days'))), body))))

  return live(() => {
    show([...market.funding()].sort((a, b) => b.past[b.past.length - 1] - a.past[a.past.length - 1]))
    const seconds = Math.floor(market.nextFunding() / 1000)
    text(left, [seconds / 3600, (seconds / 60) % 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':'))
  })
}
