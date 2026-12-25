import { createCanvas } from '../../shell/canvas.js'
import { attr, h, segmented, text } from '../../shell/dom.js'
import { clock, num, percent, short, signed, tone } from '../../shell/format.js'
import { live, market } from '../desk.js'
import { gridStep } from '../math.js'

/** @import { PanelFactory } from '@dockista/dom' */

/** Minutes of a step and how many of them. */
const SPANS = { '1D': [15, 96], '1W': [60, 168], '1M': [240, 180] }
/** @typedef {keyof typeof SPANS} Span */
const FOOT = 22
const AXIS = 58

/** @type {PanelFactory} */
export default function value(el, node, api) {
  const read = (/** @type {unknown} */ state) => /** @type {{ span?: Span } | undefined} */ (state)?.span ?? '1M'
  let span = read(node.panelState)
  const spans = segmented({ label: 'Period', options: Object.keys(SPANS), value: span, onChange: (next) => api.setState({ span: next }) })
  const total = h('strong.total')
  const change = h('span.pill')
  const time = h('span.muted')

  const picture = createCanvas(({ ctx, width, height, color, pointer }) => {
    const [minutes, count] = SPANS[span]
    const points = market.worth(minutes, count)
    const right = width - AXIS
    const bottom = height - FOOT
    const values = points.map((p) => p.value)
    const [low, high] = [Math.min(...values), Math.max(...values)]
    const pad = (high - low) * 0.1
    const y = (/** @type {number} */ v) => 6 + ((high + pad - v) / (high - low + 2 * pad)) * (bottom - 6)
    const x = (/** @type {number} */ i) => (i / (points.length - 1)) * right

    ctx.strokeStyle = color('line-soft')
    ctx.fillStyle = color('text-3')
    const grid = gridStep(high - low + 2 * pad, bottom / 56)
    for (let v = Math.ceil((low - pad) / grid) * grid; v < high + pad; v += grid) {
      const at = Math.round(y(v)) + 0.5
      if (at < 8) continue
      ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(right, at); ctx.stroke()
      ctx.fillText(`$${short(v)}`, right + 8, at)
    }
    const labels = Math.max(2, Math.floor(right / 120))
    ctx.textAlign = 'center'
    for (let n = 0; n < labels; n++) {
      const i = Math.round(((n + 0.5) / labels) * (points.length - 1))
      ctx.fillText(label(points[i].time), x(i), height - FOOT / 2)
    }

    // Against the value at the start: above it is a profit, below a loss.
    const start = Math.round(y(values[0])) + 0.5
    ctx.setLineDash([2, 4])
    ctx.strokeStyle = color('text-3')
    ctx.beginPath(); ctx.moveTo(0, start); ctx.lineTo(right, start); ctx.stroke()
    ctx.setLineDash([])
    ctx.lineJoin = 'round'
    for (const [kind, top, end] of /** @type {const} */ ([['up', 0, start], ['down', start, bottom]])) {
      ctx.save()
      ctx.beginPath(); ctx.rect(0, top, right, end - top); ctx.clip()
      ctx.beginPath()
      values.forEach((v, i) => ctx.lineTo(x(i), y(v)))
      ctx.strokeStyle = ctx.fillStyle = color(kind)
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.lineTo(right, start)
      ctx.lineTo(0, start)
      ctx.globalAlpha = 0.1
      ctx.fill()
      ctx.restore()
    }

    const at = pointer && pointer.x <= right ? Math.round((pointer.x / right) * (points.length - 1)) : points.length - 1
    const shown = points[at]
    if (pointer) {
      ctx.lineWidth = 1
      ctx.strokeStyle = color('text-3')
      ctx.beginPath(); ctx.moveTo(x(at), 0); ctx.lineTo(x(at), bottom); ctx.stroke()
    }
    ctx.beginPath(); ctx.arc(x(at), y(shown.value), 3.5, 0, 7)
    ctx.fillStyle = color('text')
    ctx.fill()
    const difference = shown.value - values[0]
    text(total, `$${num(shown.value, 0)}`)
    text(change, `${signed(difference, 0)} · ${percent(shown.value / values[0] - 1)}`)
    change.className = `pill pill--${tone(difference)}`
    text(time, at === points.length - 1 ? 'Holdings of today at the prices of each day' : new Date(shown.time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))
  }, { label: '', keyStep: () => 8 })
  /** @param {number} at */
  const label = (at) => (span === '1D' ? clock(at, false) : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))

  el.append(h('div.panel', {}, h('div.panel-head.wrap', {}, total, change, time, spans.el), h('div.fill', {}, picture.el)))
  const draw = () => {
    spans.set(span)
    picture.paint()
    attr(picture.el, 'aria-label', `Value of the portfolio over ${{ '1D': 'one day', '1W': 'one week', '1M': 'one month' }[span]}: ${total.textContent}, ${change.textContent}. Left and right move along the time.`)
  }
  return live(draw, { update(next) { span = read(next.panelState); draw() } })
}
