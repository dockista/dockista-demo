import { createCanvas } from '../../shell/canvas.js'
import { attr, h, list, text } from '../../shell/dom.js'
import { num, percent, short } from '../../shell/format.js'
import { live, market } from '../desk.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @import { Holding } from '../market.js' */

const MOST = 7

/** The largest assets and the rest as one. */
function slices() {
  const { rows, total } = market.portfolio()
  const rest = rows.slice(MOST - 1)
  if (rows.length <= MOST) return { total, parts: rows }
  const value = rest.reduce((sum, r) => sum + r.value, 0)
  return { total, parts: [...rows.slice(0, MOST - 1), { ...rest[0], symbol: 'Other', name: rest.map((r) => r.symbol).join(', '), value, share: value / total }] }
}
/** Steps of grey from strong to weak. Only the selected asset has a colour. @param {number} index */
const strength = (index) => 0.78 - index * 0.1

/** @type {PanelFactory} */
export default function allocation(el) {
  const picture = createCanvas(({ ctx, width, height, color }) => {
    const { parts, total } = slices()
    const radius = Math.min(width, height) / 2 - 3
    const ring = Math.max(10, radius * 0.24)
    const gap = 2.5 / radius
    let from = -Math.PI / 2
    parts.forEach((part, i) => {
      const to = from + part.share * 2 * Math.PI
      const isSelected = part.symbol === market.selected().symbol
      ctx.beginPath()
      ctx.arc(width / 2, height / 2, radius - ring / 2, from + gap / 2, Math.max(from + gap / 2 + 0.01, to - gap / 2))
      ctx.lineWidth = ring
      ctx.strokeStyle = color(isSelected ? 'accent' : 'text')
      ctx.globalAlpha = isSelected ? 1 : strength(i)
      ctx.stroke()
      from = to
    })
    ctx.globalAlpha = 1
    if (radius < 48) return
    ctx.textAlign = 'center'
    ctx.fillStyle = color('text')
    ctx.font = ctx.font.replace('11px', `600 ${Math.round(Math.min(24, radius / 3.6))}px`)
    ctx.fillText(`$${short(total)}`, width / 2, height / 2)
  }, { label: '' })
  const legend = h('ul.legend')
  const show = list(legend, (/** @type {Holding} */ { symbol }) => {
    const share = h('span.num')
    const value = h('span.num.muted.legend__value')
    const line = [h('i'), h('strong', {}, symbol), value, share]
    const row = symbol === 'USD' || symbol === 'Other' ? h('span.legend__row', {}, ...line) : h('button.legend__row', { type: 'button', onclick: () => market.select(symbol) }, ...line)
    return {
      el: h('li', {}, row),
      update(/** @type {Holding} */ part) {
        text(share, `${num(part.share * 100, 1)} %`)
        text(value, `$${short(part.value)}`)
        attr(row, 'aria-current', part.symbol === market.selected().symbol)
        attr(row, 'title', part.name)
      },
    }
  }, (part) => part.symbol)
  el.append(h('div.panel.allocation', {}, h('div.allocation__ring', {}, picture.el), legend))

  return live(() => {
    const { parts, total } = slices()
    show(parts)
    ;[...legend.children].forEach((li, i) => attr(/** @type {HTMLElement} */ (li), '--strength', `${Math.round(strength(i) * 100)}%`))
    attr(picture.el, 'aria-label', `Portfolio of $${num(total, 0)}: ${parts.map((p) => `${p.symbol} ${percent(p.share, 0).replace('+', '')}`).join(', ')}`)
    picture.paint()
  })
}
