import { createCanvas } from '../../shell/canvas.js'
import { attr, h, text } from '../../shell/dom.js'
import { clock, short } from '../../shell/format.js'
import { live, market } from '../desk.js'

/** @import { PanelFactory } from '@dockista/dom' */

const FOOT = 22

/** @type {PanelFactory} */
export default function liquidations(el) {
  const [shorts, longs] = [h('strong'), h('strong')]
  const period = h('span.muted')

  const picture = createCanvas(({ ctx, width, height, color, pointer }) => {
    const hours = market.liquidations(market.selected().symbol)
    const bottom = height - FOOT
    // Both sides have the same scale, and the line lies where both just fit.
    const [above, below] = [Math.max(...hours.map((h) => h.shorts)), Math.max(...hours.map((h) => h.longs))]
    const scale = (bottom - 12) / (above + below)
    const middle = Math.round(4 + above * scale)
    const step = (width - 24) / hours.length
    const size = (/** @type {number} */ v) => Math.max(1, v * scale)
    const at = pointer ? Math.max(0, Math.min(hours.length - 1, Math.floor((pointer.x - 12) / step))) : -1
    const every = Math.ceil(52 / step)
    ctx.textAlign = 'center'
    hours.forEach((hour, i) => {
      const left = 12 + i * step
      const bar = Math.max(2, Math.floor(step) - 3)
      ctx.globalAlpha = at === -1 || at === i ? 1 : 0.35
      ctx.fillStyle = color('up')
      ctx.fillRect(left, middle - 1 - size(hour.shorts), bar, size(hour.shorts))
      ctx.fillStyle = color('down')
      ctx.fillRect(left, middle + 2, bar, size(hour.longs))
      ctx.globalAlpha = 1
      ctx.fillStyle = color('text-3')
      if (i % every === every >> 1) ctx.fillText(clock(hour.time, false), left + bar / 2, height - FOOT / 2)
    })
    ctx.fillStyle = color('line-strong')
    ctx.fillRect(12, middle, width - 24, 1)
    const part = at === -1 ? hours : [hours[at]]
    text(shorts, `$${short(part.reduce((sum, h) => sum + h.shorts, 0))}`)
    text(longs, `$${short(part.reduce((sum, h) => sum + h.longs, 0))}`)
    text(period, at === -1 ? 'Last 24 hours' : `${clock(hours[at].time, false)} to ${clock(hours[at].time + 3_600_000, false)}`)
  }, { label: '', keyStep: () => picture.el.clientWidth / 25 })

  el.append(h('div.panel', {},
    h('div.panel-head.wrap', {}, h('span.key.key--up', {}, 'Shorts', shorts), h('span.key.key--down', {}, 'Longs', longs), period),
    h('div.fill', {}, picture.el)))

  return live(() => {
    picture.paint()
    attr(picture.el, 'aria-label', `Liquidations in ${market.selected().name}: shorts ${shorts.textContent}, longs ${longs.textContent}. Left and right move through the hours.`)
  })
}
