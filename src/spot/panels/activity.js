import { createCanvas } from '../../shell/canvas.js'
import { attr, h, text } from '../../shell/dom.js'
import { short } from '../../shell/format.js'
import { live, market } from '../desk.js'

/** @import { PanelFactory } from '@dockista/dom' */

const LEFT = 44
const TOP = 22
const HOUR = 3_600_000

/** @type {PanelFactory} */
export default function activity(el) {
  const readout = h('span.muted')

  const picture = createCanvas(({ ctx, width, height, color, pointer }) => {
    const candles = market.candles(market.selected().symbol, 60)
    const midnight = new Date(candles[candles.length - 1].time).setHours(0, 0, 0, 0)
    // By its time and not by its place: a day with a change of the clocks has 23 or 25 hours.
    const cells = candles.map((c) => ({ ...c, hour: new Date(c.time).getHours(), row: 6 - Math.round((midnight - new Date(c.time).setHours(0, 0, 0, 0)) / (24 * HOUR)) })).filter((c) => c.row >= 0)
    const [least, most] = [Math.min(...cells.slice(0, -1).map((c) => c.volume)), Math.max(...cells.map((c) => c.volume))]
    const [w, h] = [(width - LEFT - 12) / 24, (height - TOP - 10) / 7]
    const column = pointer ? Math.floor((pointer.x - LEFT) / w) : -1
    const row = pointer ? Math.floor((pointer.y - TOP) / h) : -1

    ctx.textAlign = 'center'
    ctx.fillStyle = color('text-3')
    const every = Math.ceil(30 / w)
    for (let hour = 0; hour < 24; hour += every) ctx.fillText(String(hour).padStart(2, '0'), LEFT + (hour + 0.5) * w, TOP / 2)
    ctx.textAlign = 'left'
    for (let day = 0; day < 7; day++) {
      ctx.fillText(new Date(midnight - (6 - day) * 24 * HOUR + 12 * HOUR).toLocaleDateString('en-GB', { weekday: 'short' }), 12, TOP + (day + 0.5) * h)
    }
    for (const cell of cells) {
      ctx.fillStyle = color('text')
      ctx.globalAlpha = 0.05 + 0.6 * Math.max(0, (cell.volume - least) / (most - least)) ** 1.2
      ctx.beginPath()
      ctx.roundRect(LEFT + cell.hour * w, TOP + cell.row * h, w - 2, h - 2, 2)
      ctx.fill()
      ctx.globalAlpha = 1
      const isNow = cell.time === candles[candles.length - 1].time
      if (!isNow && (cell.hour !== column || cell.row !== row)) continue
      ctx.strokeStyle = color(isNow ? 'accent' : 'text')
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
    const under = cells.find((c) => c.hour === column && c.row === row)
    const busiest = cells.reduce((a, b) => (b.volume > a.volume ? b : a))
    const say = (/** @type {typeof busiest} */ c) => `${new Date(c.time).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}, $${short(c.volume)}`
    text(readout, under ? say(under) : `Busiest hour: ${say(busiest)}`)
  }, { label: '', keyStep: () => (picture.el.clientWidth - LEFT - 12) / 24 })

  const title = h('span')
  el.append(h('div.panel', {}, h('div.panel-head.wrap', {}, title, readout), h('div.fill', {}, picture.el)))
  return live(() => {
    text(title, `${market.selected().symbol} volume by hour`)
    picture.paint()
    attr(picture.el, 'aria-label', `Volume by hour over seven days. ${readout.textContent}.`)
  })
}
