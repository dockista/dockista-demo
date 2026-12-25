// A simulated exchange: prices, book, trades, orders, balances, funding and liquidations. No network,
// and plain objects, so every window can read it.
import { addTo, aggregate, random, round } from './math.js'
import { FEES, estimate, largest, problem, settle } from './orders.js'

/** @import { Candle, Level } from './math.js' */
/** @import { Draft, Side } from './orders.js' */

/**
 * @typedef {object} Coin
 * @property {string} symbol
 * @property {string} name
 * @property {number} digits Of a price.
 * @property {number} lot Digits of an amount.
 * @property {number} vol Standard deviation of one day, as a share of the price.
 * @property {number} turnover USD in 24 hours, about.
 * @property {number} last
 * @property {number} previous The price one step ago.
 * @property {number} open Price 24 hours ago.
 * @property {number} high Highest price in 24 hours.
 * @property {number} low
 * @property {number} volume USD in 24 hours.
 * @property {number[]} trail Prices of the last 24 hours, oldest first, for the small chart.
 */
/** @typedef {{ id: number, time: number, price: number, size: number, side: Side }} Trade */
/**
 * @typedef {Draft & { id: number, time: number, symbol: string, filled: number, status: 'open' | 'partial' | 'filled' | 'cancelled' }} Order
 */
/** @typedef {{ symbol: string, name: string, amount: number, locked: number, price: number, value: number, change: number, share: number }} Holding */

const MINUTE = 60_000
/** Minutes of a candle. The first one is simulated, the others are made from it. */
export const FRAMES = { '5m': 5, '15m': 15, '1h': 60, '4h': 240 }
const BASE = 5
const PER_DAY = (24 * 60) / BASE
const DAYS = 32
const LEVELS = 260
const MAX_TRADES = 400
/** The smallest order, in USD. */
export const MINIMUM = 10

/** @type {[symbol: string, name: string, price: number, digits: number, lot: number, vol: number, turnover: number, funding: number][]} */
const SEEDS = [
  ['BTC', 'Bitcoin', 98420.5, 1, 5, 0.021, 31.4e9, 0.9],
  ['ETH', 'Ether', 3512.62, 2, 4, 0.031, 16.2e9, 0.7],
  ['SOL', 'Solana', 187.34, 2, 3, 0.042, 4.8e9, 1.6],
  ['XRP', 'XRP', 2.3518, 4, 1, 0.038, 5.1e9, 0.5],
  ['BNB', 'BNB', 702.4, 2, 3, 0.022, 1.7e9, 0.2],
  ['DOGE', 'Dogecoin', 0.32184, 5, 0, 0.052, 2.9e9, 2.1],
  ['ADA', 'Cardano', 0.8927, 4, 1, 0.044, 980e6, -0.4],
  ['AVAX', 'Avalanche', 38.412, 3, 2, 0.047, 610e6, 0.8],
  ['LINK', 'Chainlink', 22.841, 3, 2, 0.041, 720e6, 1.1],
  ['LTC', 'Litecoin', 104.27, 2, 3, 0.033, 540e6, -0.2],
  ['DOT', 'Polkadot', 6.914, 3, 2, 0.043, 330e6, -1.3],
  ['UNI', 'Uniswap', 13.262, 3, 2, 0.05, 290e6, 0.3],
  ['AAVE', 'Aave', 318.55, 2, 3, 0.048, 410e6, 1.2],
  ['NEAR', 'NEAR', 5.208, 3, 2, 0.052, 360e6, -0.9],
]

/** @typedef {ReturnType<typeof createMarket>} Market */

export function createMarket(seed = 11, now = Date.now) {
  const rnd = random(seed)
  const normal = (r = rnd) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())
  /** @type {Set<() => void>} */
  const listeners = new Set()
  let selected = 'BTC'
  let nextId = 48210
  let steps = 0
  /** @type {ReturnType<typeof setInterval> | undefined} */
  let timer

  // ---- prices

  /** Candles by symbol and then by minutes. @type {Map<string, Map<number, Candle[]>>} */
  const candles = new Map()

  /** @type {Coin[]} */
  const coins = SEEDS.map(([symbol, name, price, digits, lot, vol, turnover], index) => {
    candles.set(symbol, new Map([[BASE, history(random(seed * 100 + index), price, vol, turnover)]]))
    return { symbol, name, digits, lot, vol, turnover, last: price, previous: price, open: price, high: price, low: price, volume: 0, trail: [] }
  })
  const bySymbol = new Map(coins.map((c) => [c.symbol, c]))
  /** @param {string} symbol */
  const get = (symbol) => bySymbol.get(symbol) ?? coins[0]
  coins.forEach(measure)

  /**
   * Five minute candles for a month, made backwards so that they end at the price.
   * @param {() => number} r @param {number} price @param {number} vol @param {number} turnover
   */
  function history(r, price, vol, turnover) {
    const step = vol / Math.sqrt(PER_DAY)
    const start = Math.floor(now() / (BASE * MINUTE)) * BASE * MINUTE
    /** @type {Candle[]} */
    const list = []
    const phase = r() * 6
    let close = price
    for (let i = 0; i < DAYS * PER_DAY; i++) {
      const time = start - i * BASE * MINUTE
      // Calm and busy hours, and trends of several hours.
      const mood = 0.75 + 0.45 * Math.sin(i / 41 + phase) * Math.sin(i / 13)
      const change = (normal(r) * mood + Math.sin(i / 67 + phase) * 0.12 + Math.sin(i / 900 + phase) * 0.03) * step
      const open = close / (1 + change)
      const wick = () => 1 + Math.abs(normal(r)) * step * 0.5
      const hour = new Date(time).getUTCHours()
      const season = 0.7 + 0.6 * Math.exp(-(((hour - 15) / 4) ** 2)) + 0.25 * Math.exp(-(((hour - 2) / 3) ** 2))
      list.push({
        time, open, close, high: Math.max(open, close) * wick(), low: Math.min(open, close) / wick(),
        volume: (turnover / PER_DAY) * season * (0.35 + 0.5 * r() + 0.35 * Math.abs(change / step)),
      })
      close = open
    }
    return list.reverse()
  }

  /** @param {string} symbol @param {number} minutes */
  function candlesOf(symbol, minutes) {
    const own = /** @type {Map<number, Candle[]>} */ (candles.get(symbol))
    let list = own.get(minutes)
    if (!list) own.set(minutes, (list = aggregate(own.get(BASE) ?? [], minutes * MINUTE)))
    return list
  }

  /** Adds a price to all candles of a coin. @param {Coin} coin @param {number} volume */
  function record({ symbol, last }, volume) {
    for (const [minutes, list] of candles.get(symbol) ?? []) {
      const time = Math.floor(now() / (minutes * MINUTE)) * minutes * MINUTE
      const candle = list[list.length - 1]
      if (candle.time === time) addTo(candle, { high: last, low: last, close: last, volume })
      else {
        list.push({ time, open: candle.close, high: Math.max(candle.close, last), low: Math.min(candle.close, last), close: last, volume })
        list.shift()
      }
    }
  }

  /** The figures over 24 hours. @param {Coin} coin */
  function measure(coin) {
    const day = candlesOf(coin.symbol, BASE).slice(-PER_DAY)
    coin.open = day[0].open
    coin.high = Math.max(...day.map((c) => c.high))
    coin.low = Math.min(...day.map((c) => c.low))
    coin.volume = day.reduce((sum, c) => sum + c.volume, 0)
    coin.trail = [...day.filter((_, i) => i % 6 === 0).map((c) => c.open), coin.last]
  }

  // ---- book and trades, only simulated for the coin that is shown

  /** @type {Map<string, { bids: Level[], asks: Level[] }>} */
  const books = new Map()
  /** @type {Map<string, Trade[]>} */
  const trades = new Map()

  /** @param {string} symbol */
  function bookOf(symbol) {
    return books.get(symbol) ?? buildBook(symbol)
  }
  /** @param {string} symbol */
  function buildBook(symbol) {
    const coin = get(symbol)
    const { last, digits, lot, turnover } = coin
    const unit = 10 ** digits
    /** @param {1 | -1} direction */
    const side = (direction) => {
      let total = 0
      let ticks = direction > 0 ? Math.ceil(last * unit + 0.01) : Math.floor(last * unit - 0.01)
      return Array.from({ length: LEVELS }, (_, i) => {
        // Close together at the price and further apart away from it, up to about three percent. The gaps
        // are powers of two, so the prices are the same ones while the market moves.
        if (i) {
          const gap = 2 ** Math.max(0, Math.floor(Math.log2(last * unit * 0.0004 * (i / LEVELS) ** 1.3)))
          ticks = direction > 0 ? (Math.floor(ticks / gap) + 1) * gap : (Math.ceil(ticks / gap) - 1) * gap
        }
        // What waits belongs to its price: a large order stays where it is. Only its size moves a little.
        const own = random((coins.indexOf(coin) * 2 + (direction > 0 ? 1 : 0)) * 1e7 + ticks)
        const wall = own() < 0.035 ? 4 + own() * 6 : 1
        const breath = 1 + 0.25 * Math.sin(steps * (0.05 + own() * 0.2) + own() * 6)
        const size = Math.max(10 ** -lot, round((turnover / 7e5 / last) * (0.35 + i / 60) * (0.2 + own() ** 2 * 2) * wall * breath, lot))
        total += size
        return { price: round(ticks / unit, digits), size, total }
      })
    }
    const book = { bids: side(-1), asks: side(1) }
    books.set(symbol, book)
    return book
  }

  /** @param {Coin} coin @param {number} time @param {Side} side */
  function print({ symbol, last, digits, lot, turnover }, time, side) {
    const value = (turnover / 4e6) * (rnd() * 0.08 + rnd() ** 7 * 40)
    const size = Math.max(10 ** -lot, round(value / last, lot))
    const list = trades.get(symbol) ?? []
    list.unshift({ id: nextId++, time, price: round(last * (1 + (side === 'buy' ? rnd() : -rnd()) * 4e-5), digits), size, side })
    list.length = Math.min(list.length, MAX_TRADES)
    trades.set(symbol, list)
  }
  /** @param {string} symbol */
  function backfill(symbol) {
    if (trades.has(symbol)) return
    const coin = get(symbol)
    let price = coin.last
    /** @type {{ price: number, time: number, up: boolean }[]} */
    const steps = []
    for (let i = 0, time = now(); i < 240; i++) {
      const before = price / (1 + normal() * coin.vol * 0.0025)
      steps.push({ price, time: (time -= 200 + rnd() * 1800), up: price >= before })
      price = before
    }
    for (const s of steps.reverse()) print({ ...coin, last: s.price }, s.time, s.up ? 'buy' : 'sell')
  }

  // ---- orders and balances

  /** @type {Record<string, number>} */
  let balances = { USD: 84210.55, BTC: 1.2845, ETH: 14.62, SOL: 210.4, XRP: 18000, LINK: 1150, AAVE: 42.5, AVAX: 310, ADA: 7400 }
  /** Newest first. @type {Order[]} */
  let orders = []

  /** @param {Order} order */
  const isOpen = (order) => order.status === 'open' || order.status === 'partial'

  /** What open orders hold back. @param {string} asset */
  function locked(asset) {
    return orders.filter(isOpen).reduce((sum, { symbol, side, amount, filled, price }) => {
      if (side === 'sell') return sum + (symbol === asset ? amount - filled : 0)
      return sum + (asset === 'USD' ? (amount - filled) * price * (1 + FEES.maker) : 0)
    }, 0)
  }
  /** @param {string} asset */
  const available = (asset) => Math.max(0, (balances[asset] ?? 0) - locked(asset))

  /** @param {Order} order @param {number} amount @param {number} cost @param {number} rate @returns {Order} */
  function fill(order, amount, cost, rate) {
    balances = settle(balances, { symbol: order.symbol, side: order.side, amount, cost, fee: cost * rate })
    const filled = round(order.filled + amount, get(order.symbol).lot)
    return { ...order, filled, status: filled >= order.amount ? 'filled' : 'partial' }
  }

  /** What is missing for an order, see problem() in orders.js. @param {string} symbol @param {Draft} draft */
  const check = (symbol, draft) =>
    problem(draft, bookOf(symbol), available(draft.side === 'buy' ? 'USD' : symbol), { base: symbol, minimum: MINIMUM })

  /** @param {string} symbol @param {Draft} draft */
  function submit(symbol, draft) {
    const wrong = check(symbol, draft)
    if (wrong) throw new Error(wrong.text)
    const { taken, cost, average } = estimate(draft, bookOf(symbol))
    /** @type {Order} */
    let order = { ...draft, id: nextId++, time: now(), symbol, filled: 0, status: 'open' }
    // Filled at once, it has the price that was paid, which can be better than the limit.
    if (taken >= draft.amount) order.price = round(average, get(symbol).digits)
    if (taken > 0) order = fill(order, taken, cost, FEES.taker)
    orders = [order, ...orders].slice(0, 200)
    notify()
    return order
  }

  /** @param {(order: Order) => boolean} which */
  function cancel(which) {
    orders = orders.map((o) => (isOpen(o) && which(o) ? { ...o, status: 'cancelled' } : o))
    notify()
  }

  // What was left from this morning. The balances above already contain it.
  /** @type {[symbol: string, side: Side, amount: number, hours: number, away: number, filled: number][]} */
  const morning = [
    ['BTC', 'buy', 0.25, 1.2, -0.012, 0], ['BTC', 'sell', 0.4, 2.1, 0.016, 0.35], ['ETH', 'buy', 5, 2.6, -0.021, 0], ['SOL', 'sell', 60, 3.4, 0.027, 0.2],
    ['LINK', 'buy', 400, 5, -0.03, 0], ['AAVE', 'sell', 12, 5.5, 0.041, 0],
    ['BTC', 'buy', 0.18, 1.7, 0, 1], ['SOL', 'buy', 85, 2.9, 0, 1], ['ETH', 'sell', 2.4, 4.2, 0, 1], ['XRP', 'buy', 6000, 6.3, 0, 1],
    ['ADA', 'buy', 2400, 7.1, -0.02, -1], ['BTC', 'sell', 0.12, 8.4, 0, 1], ['AVAX', 'buy', 140, 9.8, 0, 1], ['AAVE', 'buy', 8.5, 11.2, 0, 1], ['LINK', 'buy', 350, 12.6, 0, 1],
  ]
  orders = morning.map(([symbol, side, amount, hours, away, filled]) => {
    const { digits, lot, last } = get(symbol)
    const list = candlesOf(symbol, BASE)
    // Done orders were filled at the price of that time, open ones wait beside the price of now.
    const price = filled === 1 ? list[list.length - 1 - Math.round((hours * 60) / BASE)].close : last * (1 + away)
    return {
      id: nextId++, time: now() - Math.round(hours * 60 * MINUTE), symbol, side, type: /** @type {const} */ ('limit'), amount, price: round(price, digits),
      filled: round(amount * Math.max(0, filled), lot), status: filled === 1 ? 'filled' : filled < 0 ? 'cancelled' : filled ? 'partial' : 'open',
    }
  })
  orders.sort((a, b) => b.time - a.time)

  // ---- funding of perpetual futures, in shares per eight hours

  const funding = new Map(SEEDS.map(([symbol, , , , , , , level]) => {
    let rate = level
    const past = Array.from({ length: 21 }, () => (rate += (level - rate) * 0.3 + normal() * 0.35) * 1e-4)
    return [symbol, past]
  }))

  // ---- time

  function step() {
    steps++
    for (const coin of coins) {
      coin.previous = coin.last
      if (rnd() < 0.4) continue
      // A little livelier than the past, so that one can see something happen.
      coin.last *= 1 + normal() * coin.vol * 0.0035
      record(coin, (coin.turnover / PER_DAY / 600) * rnd())
      measure(coin)
    }
    const shown = get(selected)
    for (let i = Math.ceil(rnd() * 3); i > 0; i--) print(shown, now(), (shown.last >= shown.previous) === rnd() < 0.8 ? 'buy' : 'sell')
    buildBook(selected)
    orders = orders.map((order) => {
      if (!isOpen(order)) return order
      const { last, lot } = get(order.symbol)
      if (order.side === 'buy' ? last > order.price : last < order.price) return order
      const amount = Math.min(order.amount - order.filled, Math.max(10 ** -lot, round(order.amount * (0.2 + rnd() * 0.5), lot)))
      return fill(order, amount, amount * order.price, FEES.maker)
    })
    for (const past of funding.values()) past[past.length - 1] += normal() * 2e-7
    notify()
  }

  function notify() {
    for (const listener of [...listeners]) listener()
  }

  backfill(selected)

  return {
    coins: () => /** @type {readonly Coin[]} */ (coins),
    get, candles: candlesOf, book: bookOf, available, check, submit, cancel, isOpen,
    /** @param {string} symbol @returns {readonly Trade[]} Newest first. */
    trades: (symbol) => trades.get(symbol) ?? [],
    orders: () => /** @type {readonly Order[]} */ (orders),
    /** @param {string} symbol @param {Omit<Draft, 'amount'>} draft */
    largest: (symbol, draft) => largest(draft, available(draft.side === 'buy' ? 'USD' : symbol), bookOf(symbol), get(symbol).lot),

    selected: () => get(selected),
    /** @param {string} symbol */
    select(symbol) {
      if (!bySymbol.has(symbol) || symbol === selected) return
      selected = symbol
      buildBook(symbol)
      backfill(symbol)
      notify()
    },
    /** The price last picked in the book or a chart, for the order entry. @type {{ symbol: string, price: number } | null} */
    picked: null,
    /** @param {number} price */
    pick(price) {
      this.picked = { symbol: selected, price: round(price, get(selected).digits) }
      notify()
    },

    /** Everything in the account, the largest first. */
    portfolio() {
      const rows = Object.entries(balances).filter(([, amount]) => amount > 0).map(([symbol, amount]) => {
        const coin = bySymbol.get(symbol)
        const price = coin?.last ?? 1
        return { symbol, name: coin?.name ?? 'US dollar', amount, locked: locked(symbol), price, value: amount * price, change: coin ? price / coin.open - 1 : 0, share: 0 }
      })
      const total = rows.reduce((sum, r) => sum + r.value, 0)
      const before = rows.reduce((sum, r) => sum + r.value / (1 + r.change), 0)
      for (const row of rows) row.share = row.value / total
      rows.sort((a, b) => b.value - a.value)
      return { rows: /** @type {Holding[]} */ (rows), total, change: total - before }
    },
    /** What the assets of now were worth at each of the last candles. @param {number} minutes @param {number} count */
    worth(minutes, count) {
      const held = Object.entries(balances).filter(([symbol]) => bySymbol.has(symbol))
        .map(([symbol, amount]) => ({ amount, list: candlesOf(symbol, minutes).slice(-count) }))
      return candlesOf(coins[0].symbol, minutes).slice(-count)
        .map(({ time }, i) => ({ time, value: held.reduce((sum, { amount, list }) => sum + amount * list[i].close, balances.USD) }))
    },

    /** The rates of the last week for each coin, the current one last. */
    funding: () => coins.map(({ symbol }) => ({ symbol, past: funding.get(symbol) ?? [] })),
    /** When the current rates are paid: every eight hours. */
    nextFunding: () => Math.ceil(now() / (480 * MINUTE)) * 480 * MINUTE - now(),
    /** Positions closed by force in each of the last 24 hours, in USD: longs when a price falls, shorts when it rises. @param {string} symbol */
    liquidations(symbol) {
      const { vol, turnover } = get(symbol)
      return candlesOf(symbol, 60).slice(-24).map(({ time, open, high, low }) => {
        const size = (/** @type {number} */ move) => turnover * 0.00025 * (move / (vol / 5)) ** 1.6
        return { time, longs: size(open / low - 1), shorts: size(high / open - 1) }
      })
    },

    /** @param {() => void} listener */
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    step,
    start(ms = 500) { timer ??= setInterval(step, ms) },
    stop() {
      clearInterval(timer)
      timer = undefined
    },
  }
}
