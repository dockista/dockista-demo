// Pure functions for the charts and the book.

/** @typedef {{ time: number, open: number, high: number, low: number, close: number, volume: number }} Candle */
/** @typedef {{ price: number, size: number, total: number }} Level `total` is the sum from the best price to here. */

/**
 * Repeatable random numbers, so that the first picture is the same after every reload.
 * @param {number} seed
 */
export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** @param {number} value @param {number} digits */
export const round = (value, digits) => Number(value.toFixed(digits))

/**
 * Longer candles from shorter ones.
 * @param {readonly Candle[]} candles @param {number} length In milliseconds.
 */
export function aggregate(candles, length) {
  /** @type {Candle[]} */
  const result = []
  for (const candle of candles) {
    const time = Math.floor(candle.time / length) * length
    const last = result[result.length - 1]
    if (last?.time === time) addTo(last, candle)
    else result.push({ ...candle, time })
  }
  return result
}

/** @param {Candle} candle @param {Omit<Candle, 'time' | 'open'>} next */
export function addTo(candle, next) {
  candle.high = Math.max(candle.high, next.high)
  candle.low = Math.min(candle.low, next.low)
  candle.close = next.close
  candle.volume += next.volume
}

/**
 * The average that gives the latest values more weight.
 * @param {readonly number[]} values @param {number} length
 */
export function ema(values, length) {
  const k = 2 / (length + 1)
  let last = values[0]
  return values.map((v) => (last += (v - last) * k))
}

/**
 * Bollinger bands: the average of the last `length` values, and `width` standard deviations around it.
 * @param {readonly number[]} values
 */
export function bands(values, length = 20, width = 2) {
  return values.map((_, i) => {
    const part = values.slice(Math.max(0, i - length + 1), i + 1)
    const middle = part.reduce((a, b) => a + b, 0) / part.length
    const spread = width * Math.sqrt(part.reduce((sum, v) => sum + (v - middle) ** 2, 0) / part.length)
    return { low: middle - spread, high: middle + spread }
  })
}

/**
 * Relative strength from 0 to 100, with the smoothing of its inventor.
 * @param {readonly number[]} values
 */
export function rsi(values, length = 14) {
  let up = 0
  let down = 0
  return values.map((v, i) => {
    const change = i ? v - values[i - 1] : 0
    const k = 1 / Math.min(i || 1, length)
    up += (Math.max(change, 0) - up) * k
    down += (Math.max(-change, 0) - down) * k
    return up + down === 0 ? 50 : (100 * up) / (up + down)
  })
}

/** The distance between grid lines: 1, 2 or 5 times a power of ten. @param {number} range @param {number} lines */
export function gridStep(range, lines) {
  const raw = range / Math.max(1, lines)
  const unit = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 5].find((m) => m * unit >= raw) ?? 10) * unit
}

/**
 * Puts the levels of a book into steps. Bids go down to the next step and asks up, so the sides never meet.
 * @param {readonly Level[]} levels From the best price on. @param {number} step @param {'buy' | 'sell'} side
 */
export function groupLevels(levels, step, side) {
  const digits = Math.max(0, Math.ceil(-Math.log10(step) - 1e-9))
  /** @type {Level[]} */
  const result = []
  for (const { price, size, total } of levels) {
    // The small share evens out what is lost in the division: 0.3 / 0.1 is 2.9999…
    const at = round((side === 'buy' ? Math.floor(price / step + 1e-7) : Math.ceil(price / step - 1e-7)) * step, digits)
    const last = result[result.length - 1]
    if (last?.price === at) Object.assign(last, { size: last.size + size, total })
    else result.push({ price: at, size, total })
  }
  return result
}
