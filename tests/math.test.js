import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aggregate, bands, ema, gridStep, groupLevels, rsi } from '../src/spot/math.js'

const candle = (/** @type {number} */ time, /** @type {number} */ open, /** @type {number} */ high, /** @type {number} */ low, /** @type {number} */ close) => ({ time, open, high, low, close, volume: 1 })

test('longer candles keep the first open, the last close and the extremes', () => {
  const result = aggregate([candle(10, 5, 6, 4, 5), candle(15, 5, 9, 5, 8), candle(20, 8, 8, 1, 2)], 10)
  assert.deepEqual(result, [{ time: 10, open: 5, high: 9, low: 4, close: 8, volume: 2 }, { time: 20, open: 8, high: 8, low: 1, close: 2, volume: 1 }])
})

test('indicators of a flat price stay at it, and strength follows the direction', () => {
  assert.deepEqual(ema([7, 7, 7], 21), [7, 7, 7])
  assert.deepEqual(bands([7, 7, 7]), Array(3).fill({ low: 7, high: 7 }))
  assert.equal(rsi([7, 7, 7]).at(-1), 50)
  assert.equal(rsi([1, 2, 3, 4]).at(-1), 100)
  assert.equal(rsi([4, 3, 2, 1]).at(-1), 0)
})

test('grid lines are 1, 2 or 5 times a power of ten', () => {
  assert.equal(gridStep(100, 5), 20)
  assert.equal(gridStep(0.7, 2), 0.5)
  assert.equal(gridStep(9, 1), 10)
})

test('grouping loses no volume and keeps the sides apart', () => {
  const bids = [{ price: 100.4, size: 1, total: 1 }, { price: 100.1, size: 2, total: 3 }, { price: 99.9, size: 3, total: 6 }]
  const asks = [{ price: 100.5, size: 1, total: 1 }, { price: 101, size: 2, total: 3 }, { price: 101.1, size: 3, total: 6 }]
  assert.deepEqual(groupLevels(bids, 1, 'buy'), [{ price: 100, size: 3, total: 3 }, { price: 99, size: 3, total: 6 }])
  assert.deepEqual(groupLevels(asks, 1, 'sell'), [{ price: 101, size: 3, total: 3 }, { price: 102, size: 3, total: 6 }])
  // Prices that lie on a step stay there, although 0.3 / 0.1 is not 3.
  for (const price of [0.3, 0.7, 98420.5]) {
    assert.equal(groupLevels([{ price, size: 1, total: 1 }], 0.1, 'buy')[0].price, price)
    assert.equal(groupLevels([{ price, size: 1, total: 1 }], 0.1, 'sell')[0].price, price)
  }
})
