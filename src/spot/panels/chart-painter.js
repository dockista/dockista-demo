import { clock, num, quantity } from '../../shell/format.js'
import { bands, ema, gridStep, rsi } from '../math.js'

/** @import { Picture } from '../../shell/canvas.js' */
/** @import { Coin, Order } from '../market.js' */
/** @import { Candle } from '../math.js' */
/** @typedef {typeof STUDIES[number]} Study */

export const STUDIES = /** @type {const} */ (['EMA', 'Bands', 'RSI', 'Volume'])
/** Width of the prices at the right. */
export const AXIS = 74
const FOOT = 22
const RSI_HEIGHT = 84

/**
 * Draws the candles with everything around them. Returns the candle under the pointer, or the last one.
 * @param {Picture} picture
 * @param {{ coin: Coin, candles: Candle[], step: number, studies: readonly Study[], orders: readonly Order[], frame: number }} options
 * @returns {Candle}
 */
export function chartPainter({ ctx, width, height, color, pointer }, { coin, candles, step, studies, orders, frame }) {
  const { digits, last, previous } = coin
  const right = width - AXIS
  const hasRsi = studies.includes('RSI') && height > 260
  const bottom = height - FOOT - (hasRsi ? RSI_HEIGHT : 0)
  const count = Math.min(candles.length, Math.ceil(right / step) + 1)
  const visible = candles.slice(-count)
  const closes = candles.map((c) => c.close)
  const band = studies.includes('Bands') ? bands(closes).slice(-count) : null
  const high = Math.max(...visible.map((c) => c.high), ...(band ?? []).map((b) => b.high))
  const low = Math.min(...visible.map((c) => c.low), ...(band ?? []).map((b) => b.low))
  const pad = (high - low) * 0.07 || 1
  const range = high - low + 2 * pad
  /** @param {number} price */
  const y = (price) => 6 + ((high + pad - price) / range) * (bottom - 6)
  /** @param {number} i */
  const x = (i) => right - (visible.length - 1 - i) * step - step / 2
  const [up, down] = [color('up'), color('down')]
  const under = pointer && pointer.x <= right ? Math.max(0, visible.length - 1 - Math.floor((right - pointer.x) / step)) : -1
  const shown = under < 0 ? visible.length - 1 : under
  const time = under < 0 ? '' : new Date(visible[under].time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const half = ctx.measureText(time).width / 2 + 7
  const timeAt = Math.max(half, Math.min(right - half, x(shown)))
  // Where a tag will lie on an axis there is no label under it.
  const isFree = (/** @type {number} */ at) => Math.abs(at - y(last)) > 16 && (under < 0 || !pointer || Math.abs(at - pointer.y) > 16)

  /** @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 */
  const line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke() }
  /** @param {readonly number[]} values @param {(value: number) => number} at */
  const curve = (values, at) => { ctx.beginPath(); values.forEach((v, i) => ctx.lineTo(x(i), at(v))); ctx.stroke() }
  /** @param {string} value @param {number} at @param {string} back @param {string} front */
  const tag = (value, at, back, front) => {
    ctx.fillStyle = back
    ctx.beginPath(); ctx.roundRect(right + 2, at - 9, AXIS - 4, 18, 3); ctx.fill()
    ctx.fillStyle = front
    ctx.fillText(value, right + 8, at + 0.5)
  }

  // Grid
  ctx.fillStyle = color('text-3')
  ctx.strokeStyle = color('line-soft')
  ctx.lineWidth = 1
  const grid = gridStep(range, bottom / 58)
  for (let price = Math.ceil((low - pad) / grid) * grid; price < high + pad; price += grid) {
    const at = Math.round(y(price)) + 0.5
    if (at < 8 || at > bottom - 6) continue
    line(0, at, right, at)
    if (isFree(at)) ctx.fillText(num(price, digits), right + 8, at)
  }
  // Round times, so that the labels stay with their candles.
  const every = [1, 2, 3, 4, 6, 8, 12, 16, 24, 48].find((n) => n * step >= 92) ?? 96
  ctx.textAlign = 'center'
  const offset = new Date(visible[0].time).getTimezoneOffset()
  visible.forEach((c, i) => {
    if (Math.floor((c.time / 60_000 - offset) / frame) % every || x(i) < 30 || x(i) > right - 20) return
    const at = Math.round(x(i)) + 0.5
    line(at, 0, at, height - FOOT)
    if (under >= 0 && Math.abs(at - timeAt) < half + 22) return
    const isDay = frame >= 240 || new Date(c.time).getHours() + new Date(c.time).getMinutes() === 0
    ctx.fillText(isDay ? new Date(c.time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : clock(c.time, false), at, height - FOOT / 2)
  })
  ctx.textAlign = 'left'

  // Candles
  ctx.save()
  ctx.beginPath(); ctx.rect(0, 0, right, height - FOOT); ctx.clip()
  if (band) {
    ctx.beginPath()
    band.forEach((b, i) => ctx.lineTo(x(i), y(b.high)))
    for (let i = band.length - 1; i >= 0; i--) ctx.lineTo(x(i), y(band[i].low))
    ctx.fillStyle = color('text-2')
    ctx.globalAlpha = 0.07
    ctx.fill()
    ctx.globalAlpha = 0.45
    ctx.strokeStyle = color('text-3')
    curve(band.map((b) => b.high), y)
    curve(band.map((b) => b.low), y)
    ctx.globalAlpha = 1
  }
  const body = Math.max(1, Math.floor(step * 0.66))
  const most = Math.max(...visible.map((c) => c.volume))
  visible.forEach((c, i) => {
    ctx.fillStyle = ctx.strokeStyle = c.close >= c.open ? up : down
    const left = Math.round(x(i) - body / 2)
    if (studies.includes('Volume')) {
      const h = (c.volume / most) * bottom * 0.17
      ctx.globalAlpha = 0.24
      ctx.fillRect(left, bottom - h, body, h)
      ctx.globalAlpha = 1
    }
    const middle = left + body / 2
    line(middle, y(c.high), middle, y(c.low))
    const top = y(Math.max(c.open, c.close))
    ctx.fillRect(left, top, body, Math.max(1, y(Math.min(c.open, c.close)) - top))
  })
  if (studies.includes('EMA')) {
    ctx.strokeStyle = color('accent')
    ctx.lineWidth = 1.5
    ctx.lineJoin = 'round'
    curve(ema(closes, 21).slice(-count), y)
  }

  if (hasRsi) {
    const top = bottom + 12
    const foot = height - FOOT - 6
    const at = (/** @type {number} */ v) => foot - (v / 100) * (foot - top)
    ctx.lineWidth = 1
    ctx.strokeStyle = color('line')
    line(0, bottom + 0.5, right, bottom + 0.5)
    ctx.setLineDash([2, 4])
    line(0, at(70), right, at(70))
    line(0, at(30), right, at(30))
    ctx.setLineDash([])
    ctx.strokeStyle = color('text-2')
    ctx.lineWidth = 1.25
    const values = rsi(closes).slice(-count)
    curve(values, at)
    ctx.fillStyle = color('text-2')
    ctx.fillText(`RSI ${num(values[shown], 0)}`, 8, top + 2)
    ctx.restore()
    ctx.save()
    ctx.fillStyle = color('text-3')
    ctx.fillText('70', right + 8, at(70))
    ctx.fillText('30', right + 8, at(30))
  }
  ctx.restore()

  // Own orders that wait here
  for (const order of orders) {
    const at = Math.round(y(order.price))
    if (at < 10 || at > bottom - 10) continue
    const label = `${order.side === 'buy' ? 'Buy' : 'Sell'} ${quantity(order.amount - order.filled, coin.lot)}`
    const space = ctx.measureText(label).width + 14
    // On the right, but near the price it would cover the latest candles.
    const left = Math.abs(at - y(last)) < 48 ? 8 : right - space - 2
    ctx.fillStyle = order.side === 'buy' ? up : down
    ctx.globalAlpha = 0.5
    ctx.fillRect(0, at, right, 1)
    ctx.globalAlpha = 1
    ctx.beginPath(); ctx.roundRect(left, at - 8.5, space, 18, 3); ctx.fill()
    ctx.fillStyle = color('card')
    ctx.fillText(label, left + 7, at + 1)
  }

  // The last price, and the crosshair
  const lastTone = last < previous ? down : up
  ctx.setLineDash([1, 3])
  ctx.strokeStyle = lastTone
  line(0, y(last), right, y(last))
  ctx.setLineDash([])
  tag(num(last, digits), y(last), lastTone, color('card'))

  if (under < 0 || !pointer) return visible[shown]
  ctx.strokeStyle = color('text-3')
  ctx.setLineDash([3, 3])
  line(x(shown), 0, x(shown), height - FOOT)
  if (pointer.y < bottom) line(0, pointer.y, right, pointer.y)
  ctx.setLineDash([])
  if (pointer.y < bottom) tag(num(high + pad - ((pointer.y - 6) / (bottom - 6)) * range, digits), pointer.y, color('line-strong'), color('text'))
  ctx.fillStyle = color('line-strong')
  ctx.beginPath(); ctx.roundRect(timeAt - half, height - FOOT + 2, half * 2, 18, 3); ctx.fill()
  ctx.fillStyle = color('text')
  ctx.textAlign = 'center'
  ctx.fillText(time, timeAt, height - FOOT / 2 + 0.5)
  return visible[shown]
}
