import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FRAMES, createMarket } from '../src/spot/market.js'

const start = Date.UTC(2026, 10, 3, 14, 32)

test('the market is the same after every start, and its figures fit together', () => {
  const market = createMarket(11, () => start)
  assert.deepEqual(market.book('BTC'), createMarket(11, () => start).book('BTC'))
  for (const coin of market.coins()) {
    for (const minutes of Object.values(FRAMES)) assert.equal(market.candles(coin.symbol, minutes).at(-1)?.close, coin.last)
    assert.ok(coin.low <= coin.last && coin.last <= coin.high)
  }
  const { rows, total } = market.portfolio()
  assert.ok(Math.abs((market.worth(60, 24).at(-1)?.value ?? 0) - total) < 1e-6)
  assert.ok(Math.abs(rows.reduce((sum, r) => sum + r.share, 0) - 1) < 1e-9)
})

test('while time passes the book never crosses, candles go on and no balance gets negative', () => {
  let time = start
  const market = createMarket(3, () => time)
  market.submit('BTC', { side: 'buy', type: 'limit', amount: 0.1, price: market.get('BTC').last * 0.9999 })
  const first = market.candles('BTC', 5).at(-1)?.time ?? 0
  for (let i = 0; i < 1500; i++) {
    time += 500
    market.step()
    const { bids, asks } = market.book('BTC')
    assert.ok(bids[0].price < asks[0].price)
    assert.ok(market.portfolio().rows.every((r) => r.amount >= 0 && r.locked <= r.amount + 1e-9))
  }
  assert.equal(market.candles('BTC', 5).at(-1)?.time, first + 10 * 60_000)
  assert.equal(market.orders()[0].status, 'filled')
})

test('the book keeps its size, and a large order stays at its price while the market moves', () => {
  let time = start
  const market = createMarket(5, () => (time += 1))
  const volume = () => market.book('BTC').asks[200].total
  const before = volume()
  // The first level that stands out, far enough away not to be reached.
  const wall = market.book('BTC').asks.slice(150).reduce((a, b) => (b.size > a.size ? b : a))
  for (let i = 0; i < 20; i++) market.step()
  assert.ok((market.book('BTC').asks.find((l) => l.price === wall.price)?.size ?? 0) > wall.size / 2)
  for (let i = 0; i < 1500; i++) market.step()
  assert.ok(volume() / before > 0.6 && volume() / before < 1.6, `${before} became ${volume()}`)
  for (const { symbol, last } of market.coins()) {
    const { bids, asks } = market.book(symbol)
    // The widest range of the depth chart.
    assert.ok(asks[asks.length - 1].price > last * 1.02 && bids[bids.length - 1].price < last * 0.98, symbol)
  }
})

test('an order that is filled at once shows what was paid', () => {
  const market = createMarket(11, () => start)
  const ask = market.book('BTC').asks[0].price
  const order = market.submit('BTC', { side: 'buy', type: 'limit', amount: 0.001, price: ask * 1.01 })
  assert.equal(order.status, 'filled')
  assert.equal(order.price, ask)
})

test('an open order holds its money back until it is cancelled', () => {
  const market = createMarket(11, () => start)
  const before = market.available('USD')
  const order = market.submit('ETH', { side: 'buy', type: 'limit', amount: 1, price: 3000 })
  assert.equal(order.status, 'open')
  assert.ok(Math.abs(before - market.available('USD') - 3003) < 1e-6)
  market.cancel((o) => o.id === order.id)
  assert.ok(Math.abs(before - market.available('USD')) < 1e-6)
  assert.throws(() => market.submit('ETH', { side: 'buy', type: 'market', amount: 1e6, price: 0 }), /Not enough USD/)
})
