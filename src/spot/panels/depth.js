import { createCanvas } from '../../shell/canvas.js'
import { attr, h, segmented, text } from '../../shell/dom.js'
import { num, percent, short } from '../../shell/format.js'
import { live, market } from '../desk.js'
import { gridStep } from '../math.js'

/** @import { PanelFactory } from '@dockista/dom' */

const RANGES = { '0.5 %': 0.005, '1 %': 0.01, '2 %': 0.02 }
const FOOT = 22

/** @type {PanelFactory} */
export default function depth(el, node, api) {
  let range = /** @type {{ range?: keyof typeof RANGES } | undefined} */ (node.panelState)?.range ?? '1 %'
  const ranges = segmented({ label: 'Range around the price', options: Object.keys(RANGES), value: range, onChange: (value) => api.setState({ range: value }) })
  const readout = h('p.readout')
  /** The price at the pointer, for a click. */
  let price = 0

  const picture = createCanvas(({ ctx, width, height, color, pointer }) => {
    const { symbol, digits } = market.selected()
    const { bids, asks } = market.book(symbol)
    const middle = (bids[0].price + asks[0].price) / 2
    const reach = middle * RANGES[range]
    const bottom = height - FOOT
    const x = (/** @type {number} */ p) => width / 2 + ((p - middle) / reach) * (width / 2)
    const sides = [bids, asks].map((levels) => levels.filter((l) => Math.abs(l.price - middle) <= reach))
    const most = Math.max(...sides.map((s) => s[s.length - 1].total)) * 1.12
    const y = (/** @type {number} */ total) => bottom - (total / most) * (bottom - 10)

    ctx.lineWidth = 1
    ctx.strokeStyle = color('line-soft')
    const rows = gridStep(most, height / 64)
    for (let total = rows; total < most; total += rows) {
      const at = Math.round(y(total)) + 0.5
      ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(width, at); ctx.stroke()
    }
    sides.forEach((levels, side) => {
      const edge = side ? width : 0
      ctx.beginPath()
      ctx.moveTo(x(levels[0].price), bottom)
      let before = bottom
      for (const level of levels) {
        ctx.lineTo(x(level.price), before)
        ctx.lineTo(x(level.price), (before = y(level.total)))
      }
      ctx.lineTo(edge, before)
      ctx.strokeStyle = ctx.fillStyle = color(side ? 'down' : 'up')
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.lineTo(edge, bottom)
      ctx.globalAlpha = 0.13
      ctx.fill()
      ctx.globalAlpha = 1
    })

    // Labels after the areas, so they stay readable on top of them.
    ctx.fillStyle = color('text-2')
    ctx.strokeStyle = color('card')
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    for (let total = rows; total < most; total += rows) {
      ctx.strokeText(short(total), 8, y(total) - 8)
      ctx.fillText(short(total), 8, y(total) - 8)
    }
    ctx.fillStyle = color('text-3')
    ctx.textAlign = 'center'
    const columns = gridStep(2 * reach, width / 110)
    for (let p = Math.ceil((middle - reach) / columns) * columns; p < middle + reach; p += columns) {
      if (x(p) > 34 && x(p) < width - 34) ctx.fillText(num(p, digits), x(p), height - FOOT / 2)
    }
    ctx.setLineDash([2, 4])
    ctx.strokeStyle = color('text-3')
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(width / 2, 0); ctx.lineTo(width / 2, bottom); ctx.stroke()
    ctx.setLineDash([])

    if (!pointer) {
      const [bid, ask] = sides.map((s) => s[s.length - 1])
      text(readout, `Within ${range}: ${num(bid.total, 1)} ${symbol} bid, ${num(ask.total, 1)} ${symbol} asked`)
      return
    }
    price = middle + ((pointer.x - width / 2) / (width / 2)) * reach
    const side = price < middle ? 0 : 1
    const reached = sides[side].filter((l) => (side ? l.price <= price : l.price >= price))
    const total = reached[reached.length - 1]?.total ?? 0
    const cost = reached.reduce((sum, l) => sum + l.size * l.price, 0)
    ctx.strokeStyle = color('text-2')
    ctx.beginPath(); ctx.moveTo(pointer.x, 0); ctx.lineTo(pointer.x, bottom); ctx.stroke()
    ctx.beginPath(); ctx.arc(pointer.x, y(total), 4, 0, 7)
    ctx.fillStyle = color(side ? 'down' : 'up')
    ctx.fill()
    ctx.strokeStyle = color('card')
    ctx.lineWidth = 2
    ctx.stroke()
    text(readout, `${side ? 'Buying' : 'Selling'} ${num(total, 2)} ${symbol} ($${short(cost)}) moves the price to ${num(price, digits)}, ${percent(price / middle - 1)}`)
  }, {
    label: '', keyStep: () => 8,
    onclick: () => market.pick(price),
    onkeydown: (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter' && price) market.pick(price) },
  })

  el.append(h('div.panel', {}, h('div.panel-head.wrap', {}, readout, ranges.el), h('div.fill', {}, picture.el)))

  return live(() => {
    ranges.set(range)
    attr(picture.el, 'aria-label', `Order book depth of ${market.selected().name}. Left and right move along the prices, Enter takes one over into the order entry.`)
    picture.paint()
  }, {
    update(next) {
      range = /** @type {{ range?: keyof typeof RANGES } | undefined} */ (next.panelState)?.range ?? '1 %'
      ranges.set(range)
      picture.paint()
    },
  })
}
