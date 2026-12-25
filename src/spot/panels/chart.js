import { createCanvas } from '../../shell/canvas.js'
import { attr, h, list, segmented, text } from '../../shell/dom.js'
import { num, percent, short, signed, tone } from '../../shell/format.js'
import { live, market } from '../desk.js'
import { FRAMES } from '../market.js'
import { AXIS, STUDIES, chartPainter } from './chart-painter.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @import { Study } from './chart-painter.js' */
/** @typedef {{ frame: keyof typeof FRAMES, studies: Study[], step: number }} State */

const MOST = 700

/** @type {PanelFactory} */
export default function chart(el, node, api) {
  /** @type {State} */
  let state = { frame: '15m', studies: ['EMA', 'Bands'], step: 9, .../** @type {Partial<State>} */ (node.panelState) }
  /** @param {Partial<State>} change */
  const set = (change) => { state = { ...state, ...change }; api.setState(state); draw() }
  /** @param {number} factor */
  const zoom = (factor) => set({ step: Math.max(4, Math.min(28, state.step * factor)) })
  /** As many as the widest screen shows at the smallest zoom, not the whole month. */
  const candles = () => market.candles(market.selected().symbol, FRAMES[state.frame]).slice(-MOST)

  const pair = h('h2', {}, h('span'), h('small'))
  const price = h('strong.quote__price')
  const change = h('span.pill')
  const dayList = h('dl.day')
  const showDay = list(dayList, figure, (/** @type {[string, string]} */ [name]) => name)
  const ohlc = h('dl.ohlc')
  const showOhlc = list(ohlc, figure, (/** @type {[string, string]} */ [name]) => name)

  const frames = segmented({ label: 'Time frame', options: Object.keys(FRAMES), value: state.frame, onChange: (frame) => set({ frame: /** @type {State['frame']} */ (frame) }) })
  const studies = STUDIES.map((name) => h('button.chip', { type: 'button', onclick: () => set({
    studies: state.studies.includes(name) ? state.studies.filter((s) => s !== name) : [...state.studies, name],
  }) }, name))

  const picture = createCanvas((p) => {
    const coin = market.selected()
    const all = candles()
    // Zoomed out, a wide panel would show more candles than there are.
    const step = Math.max(state.step, (p.width - AXIS) / (all.length - 1))
    const orders = market.orders().filter((o) => o.symbol === coin.symbol && market.isOpen(o))
    const under = chartPainter(p, { coin, candles: all, step, studies: state.studies, orders, frame: FRAMES[state.frame] })
    showOhlc([...(/** @type {const} */ (['open', 'high', 'low', 'close'])).map((k) => /** @type {[string, string]} */ ([k[0].toUpperCase() + k.slice(1), num(under[k], coin.digits)])), ['Volume', `$${short(under.volume, 1, 1)}`]])
  }, {
    label: '', keyStep: () => state.step,
    onwheel: (/** @type {WheelEvent} */ e) => zoom(e.deltaY > 0 ? 0.92 : 1.08),
    onkeydown: (/** @type {KeyboardEvent} */ e) => {
      if (e.key === '+' || e.key === '-') zoom(e.key === '+' ? 1.15 : 0.87)
    },
  })

  el.append(h('div.panel', {},
    h('div.panel-head.quote', {}, pair, price, change, dayList),
    h('div.chart__tools', {}, frames.el, h('div.chips', { role: 'group', 'aria-label': 'Indicators' }, ...studies), ohlc),
    h('div.fill', {}, picture.el)))

  function draw() {
    const { symbol, name, digits, last, open, high, low, volume } = market.selected()
    text(/** @type {Node} */ (pair.firstChild), `${symbol} / USD`)
    text(/** @type {Node} */ (pair.lastChild), name)
    text(price, num(last, digits))
    text(change, `${signed(last - open, digits)} · ${percent(last / open - 1)}`)
    change.className = `pill pill--${tone(last - open)}`
    showDay([['24 h high', num(high, digits)], ['24 h low', num(low, digits)], ['24 h volume', `$${short(volume)}`]])
    frames.set(state.frame)
    studies.forEach((button, i) => attr(button, 'aria-pressed', state.studies.includes(STUDIES[i])))
    attr(picture.el, 'aria-label', `${name}, ${state.frame} candles, last price ${num(last, digits)}. Left and right move the crosshair, plus and minus zoom.`)
    picture.paint()
  }

  return live(draw, { update(next) { state = { ...state, .../** @type {Partial<State>} */ (next.panelState) }; draw() } })
}

/** @param {[string, string]} entry */
function figure([name]) {
  const value = h('dd')
  return { el: h('div', {}, h('dt', {}, name), value), update: (/** @type {[string, string]} */ [, next]) => text(value, next) }
}
