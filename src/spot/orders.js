// What an order costs and what it does to the balances. Pure functions: this is where money is counted.

/** @import { Level } from './math.js' */
/** @typedef {'buy' | 'sell'} Side */
/** @typedef {{ side: Side, type: 'limit' | 'market', amount: number, price: number, postOnly?: boolean }} Draft */
/** @typedef {{ bids: readonly Level[], asks: readonly Level[] }} Book */

/** As shares of the value. A maker waits in the book, a taker trades with those who do. */
export const FEES = { maker: 0.001, taker: 0.002 }

/** @param {Draft} draft @param {Book} book */
const reachable = ({ side, type, price }, book) => {
  const levels = side === 'buy' ? book.asks : book.bids
  return type === 'market' ? levels : levels.filter((l) => (side === 'buy' ? l.price <= price : l.price >= price))
}

/**
 * What will happen to an order: the part that trades at once takes the best levels of the book, the rest waits.
 * @param {Draft} draft @param {Book} book
 */
export function estimate(draft, book) {
  const levels = reachable(draft, book)
  let left = draft.amount
  let cost = 0
  for (const level of levels) {
    if (left <= 0) break
    const size = Math.min(left, level.size)
    cost += size * level.price
    left -= size
  }
  // The simulated book ends somewhere. A market order that is larger gets the rest at its last price.
  if (draft.type === 'market' && left > 0) {
    cost += left * levels[levels.length - 1].price
    left = 0
  }
  const taken = draft.amount - left
  const value = cost + left * draft.price
  const fee = cost * FEES.taker + left * draft.price * FEES.maker
  const best = (draft.side === 'buy' ? book.asks : book.bids)[0].price
  return {
    taken, cost, value, fee,
    average: draft.amount > 0 ? value / draft.amount : 0,
    /** How much worse than the best price the part is that trades at once. */
    slippage: taken > 0 ? Math.abs(cost / taken / best - 1) : 0,
    /** What leaves the account for a buy, what arrives for a sale. */
    total: draft.side === 'buy' ? value + fee : value - fee,
  }
}

/**
 * The largest amount the money is enough for, in steps of the smallest amount.
 * @param {Omit<Draft, 'amount'>} draft @param {number} available @param {Book} book @param {number} lot
 */
export function largest(draft, available, book, lot) {
  const unit = 10 ** lot
  // The small share evens out what a balance such as 0.29 loses in the multiplication.
  if (draft.side === 'sell') return Math.floor(available * unit + 1e-6) / unit
  let money = available / (1 + FEES.taker)
  if (draft.type === 'limit') return draft.price > 0 ? Math.floor((money / draft.price) * unit) / unit : 0
  let amount = 0
  for (const level of book.asks) {
    const size = Math.min(level.size, money / level.price)
    amount += size
    money -= size * level.price
    if (size < level.size) break
  }
  return Math.floor(amount * unit) / unit
}

/**
 * Why an order cannot be sent, in words, and which field it is about. null if it can.
 * @param {Draft} draft @param {Book} book @param {number} available @param {{ base: string, minimum: number }} rules
 * @returns {{ field: 'price' | 'amount', text: string } | null}
 */
export function problem(draft, book, available, { base, minimum }) {
  if (draft.type === 'limit' && !(draft.price > 0)) return { field: 'price', text: 'Enter a price above zero.' }
  if (!(draft.amount > 0)) return { field: 'amount', text: 'Enter an amount above zero.' }
  const { total, value, taken } = estimate(draft, book)
  if (!Number.isFinite(value)) return { field: 'amount', text: 'Enter a smaller amount.' }
  if (value < minimum) return { field: 'amount', text: `The smallest order is ${minimum} USD.` }
  if (draft.side === 'buy' ? total > available : draft.amount > available) {
    return { field: 'amount', text: `Not enough ${draft.side === 'buy' ? 'USD' : base} for this order.` }
  }
  if (draft.type === 'limit' && draft.postOnly && taken > 0) {
    return { field: 'price', text: `Post only: the price must be ${draft.side === 'buy' ? 'below the best ask' : 'above the best bid'}.` }
  }
  return null
}

/**
 * The balances after a fill.
 * @param {Readonly<Record<string, number>>} balances
 * @param {{ symbol: string, side: Side, amount: number, cost: number, fee: number }} fill
 * @returns {Record<string, number>}
 */
export function settle(balances, { symbol, side, amount, cost, fee }) {
  const sign = side === 'buy' ? 1 : -1
  return { ...balances, [symbol]: (balances[symbol] ?? 0) + sign * amount, USD: balances.USD - sign * cost - fee }
}
