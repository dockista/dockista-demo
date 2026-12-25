import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FEES, estimate, largest, problem, settle } from '../src/spot/orders.js'

const book = {
  bids: [{ price: 99, size: 2, total: 2 }, { price: 98, size: 5, total: 7 }],
  asks: [{ price: 100, size: 1, total: 1 }, { price: 102, size: 3, total: 4 }],
}
const rules = { base: 'BTC', minimum: 10 }
const near = (/** @type {number} */ a, /** @type {number} */ b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`)

test('a market order walks the book and pays the taker fee', () => {
  const buy = estimate({ side: 'buy', type: 'market', amount: 2, price: 0 }, book)
  near(buy.cost, 202)
  near(buy.average, 101)
  near(buy.slippage, 0.01)
  near(buy.total, 202 * (1 + FEES.taker))
  near(estimate({ side: 'sell', type: 'market', amount: 2, price: 0 }, book).total, 198 * (1 - FEES.taker))
})

test('a limit order takes what is cheap enough and waits with the rest as a maker', () => {
  const order = estimate({ side: 'buy', type: 'limit', amount: 3, price: 101 }, book)
  near(order.taken, 1)
  near(order.fee, 100 * FEES.taker + 202 * FEES.maker)
  assert.equal(estimate({ side: 'buy', type: 'limit', amount: 3, price: 99.5 }, book).taken, 0)
})

test('the largest amount can be paid, one step more cannot', () => {
  for (const draft of /** @type {const} */ ([{ side: 'buy', type: 'market', price: 0 }, { side: 'buy', type: 'limit', price: 100 }])) {
    for (const money of [50, 100, 217.33, 400]) {
      const amount = largest(draft, money, book, 3)
      assert.equal(problem({ ...draft, amount }, book, money, rules), null)
      assert.ok(estimate({ ...draft, amount: amount + 0.002 }, book).cost * (1 + FEES.taker) > money || draft.type === 'limit')
    }
  }
  assert.equal(largest({ side: 'sell', type: 'market', price: 0 }, 0.29, book, 2), 0.29)
  assert.equal(largest({ side: 'buy', type: 'limit', price: NaN }, 100, book, 2), 0)
})

test('every reason to refuse an order names its field', () => {
  const draft = /** @type {const} */ ({ side: 'buy', type: 'limit', amount: 1, price: 99 })
  assert.equal(problem(draft, book, 1000, rules), null)
  assert.equal(problem({ ...draft, price: NaN }, book, 1000, rules)?.field, 'price')
  assert.equal(problem({ ...draft, amount: NaN }, book, 1000, rules)?.field, 'amount')
  assert.equal(problem({ ...draft, amount: 0.01 }, book, 1000, rules)?.text, 'The smallest order is 10 USD.')
  assert.equal(problem(draft, book, 99, rules)?.text, 'Not enough USD for this order.')
  assert.equal(problem({ ...draft, side: 'sell', price: 101 }, book, 0.5, rules)?.text, 'Not enough BTC for this order.')
  assert.equal(problem({ ...draft, price: 100, postOnly: true }, book, 1000, rules)?.field, 'price')
})

test('a fill moves money and coins, and only the fee is lost', () => {
  const before = { USD: 1000, BTC: 1 }
  const bought = settle(before, { symbol: 'BTC', side: 'buy', amount: 2, cost: 200, fee: 0.4 })
  assert.deepEqual(bought, { USD: 799.6, BTC: 3 })
  const sold = settle(bought, { symbol: 'BTC', side: 'sell', amount: 2, cost: 200, fee: 0.4 })
  near(sold.USD, 999.2)
  assert.equal(sold.BTC, 1)
})
