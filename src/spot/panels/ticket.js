import { attr, h, segmented, text } from '../../shell/dom.js'
import { num, percent } from '../../shell/format.js'
import { live, market } from '../desk.js'
import { FEES, estimate } from '../orders.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @typedef {{ side: 'buy' | 'sell', type: 'Limit' | 'Market', price: string, amount: string, postOnly: boolean }} Draft */

/** @type {Draft} */
const EMPTY = { side: 'buy', type: 'Limit', price: '', amount: '', postOnly: false }
let count = 0

/** @type {PanelFactory} */
export default function ticket(el, node, api) {
  const id = `ticket-${count++}`
  /** Kept in the layout, so it goes along when the panel moves to another window. @type {Draft} */
  let draft = { ...EMPTY, .../** @type {Partial<Draft>} */ (node.panelState) }
  let message = ''
  let picked = market.picked
  let { symbol } = market.selected()
  /** @param {Partial<Draft>} change */
  const set = (change) => { message = ''; draft = { ...draft, ...change }; api.setState(draft); draw() }

  const sides = (/** @type {const} */ (['buy', 'sell'])).map((side) => {
    const price = h('strong')
    const button = h('button', { type: 'button', 'data-side': side, onclick: () => set({ side }) }, h('span', {}, side === 'buy' ? 'Buy' : 'Sell'), price)
    return { side, price, button }
  })
  const types = segmented({ label: 'Order type', options: ['Limit', 'Market'], value: draft.type, onChange: (type) => set({ type: /** @type {Draft['type']} */ (type) }) })
  const price = h('input.input', { id: `${id}-price`, inputmode: 'decimal', autocomplete: 'off', 'aria-describedby': `${id}-note`, oninput: () => set({ price: price.value }) })
  const amount = h('input.input', { id: `${id}-amount`, inputmode: 'decimal', autocomplete: 'off', placeholder: '0', 'aria-describedby': `${id}-note`, oninput: () => set({ amount: amount.value }) })
  const unit = h('span.field__unit')
  const priceField = h('div.field', {}, h('label', { for: price.id }, 'Limit price'), h('div.field__box', {}, price, h('span.field__unit', {}, 'USD')))
  const available = h('span')
  const slider = h('input.slider', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Share of the available balance', oninput: () => {
    const { lot } = market.selected()
    set({ amount: slider.value === '0' ? '' : String(Number((most() * Number(slider.value) / 100 - 0.5 * 10 ** -lot).toFixed(lot))) })
  } })
  const share = h('output')
  const postOnly = h('input', { type: 'checkbox', onchange: () => set({ postOnly: postOnly.checked }) })
  const postLabel = h('label.check', { title: 'The order is refused if it would trade at once' }, postOnly, 'Post only')
  const figures = ['Average price', 'Order value', 'Fee', 'Total'].map((name) => ({ name: h('dt', {}, name), value: h('dd') }))
  const submit = h('button.button')
  const note = h('p.ticket__note', { id: `${id}-note`, role: 'status' })

  el.append(h('form.scroll.panel.ticket', { onsubmit: (/** @type {Event} */ e) => { e.preventDefault(); send() } },
    h('div.sides', { role: 'group', 'aria-label': 'Side' }, ...sides.map((s) => s.button)),
    types.el, priceField,
    h('div.field', {}, h('div.field__line', {}, h('label', { for: amount.id }, 'Amount'), available), h('div.field__box', {}, amount, unit)),
    h('div.field', {}, h('div.slider__box', {}, slider, share)),
    postLabel,
    h('dl.sums', {}, ...figures.map((f) => h('div', {}, f.name, f.value))),
    h('div.ticket__foot', {}, submit, note)))

  const order = () => {
    const { last } = market.selected()
    const type = /** @type {'limit' | 'market'} */ (draft.type.toLowerCase())
    // An empty field means the price that is shown in it.
    const limit = draft.price.trim() === '' ? bestPrice() : read(draft.price)
    return { side: draft.side, type, price: type === 'market' ? last : limit, amount: read(draft.amount), postOnly: draft.postOnly }
  }
  function bestPrice() {
    const { bids, asks } = market.book(symbol)
    return draft.side === 'buy' ? bids[0].price : asks[0].price
  }
  const most = () => market.largest(symbol, order())

  function send() {
    if (market.check(symbol, order())) return
    const { digits } = market.selected()
    const done = market.submit(symbol, order())
    const what = `${done.side === 'buy' ? 'Buy' : 'Sell'} ${done.amount} ${symbol}`
    set({ amount: '' })
    // The button is disabled now and would lose the focus.
    amount.focus()
    message = done.status === 'filled' ? `Filled: ${what} at ${num(done.price, digits)}` : done.status === 'partial' ? `Partly filled: ${what}` : `Order placed: ${what} at ${num(done.price, digits)}`
    draw()
  }

  function draw() {
    const coin = market.selected()
    // A price belongs to its coin. The amount does too.
    if (coin.symbol !== symbol) {
      symbol = coin.symbol
      if (draft.price || draft.amount) return set({ price: '', amount: '' })
      message = ''
    }
    if (market.picked !== picked) {
      picked = market.picked
      if (picked?.symbol === symbol) return set({ price: String(picked.price), type: 'Limit' })
    }
    const { digits } = coin
    const book = market.book(symbol)
    const now = order()
    const isLimit = now.type === 'limit'
    const isEmpty = draft.amount.trim() === ''
    const wrong = market.check(symbol, now)
    for (const s of sides) {
      attr(s.button, 'aria-pressed', s.side === draft.side)
      text(s.price, num(s.side === 'buy' ? book.asks[0].price : book.bids[0].price, digits))
    }
    types.set(draft.type)
    priceField.hidden = !isLimit
    postLabel.hidden = !isLimit
    price.placeholder = num(bestPrice(), digits)
    if (price.value !== draft.price) price.value = draft.price
    if (amount.value !== draft.amount) amount.value = draft.amount
    postOnly.checked = draft.postOnly
    text(unit, symbol)
    const free = market.available(draft.side === 'buy' ? 'USD' : symbol)
    text(available, `Available ${draft.side === 'buy' ? `$${num(free)}` : `${num(free, Math.min(4, coin.lot))} ${symbol}`}`)
    const limit = most()
    const part = limit > 0 && now.amount > 0 ? Math.min(100, Math.round((now.amount / limit) * 100)) : 0
    if (document.activeElement !== slider) slider.value = String(part)
    attr(slider, '--share', `${slider.value}%`)
    slider.disabled = limit <= 0
    text(share, `${slider.value} %`)

    const sums = now.amount > 0 && now.price > 0 ? estimate(now, book) : null
    const takes = sums ? sums.taken / now.amount : isLimit ? 0 : 1
    text(figures[0].value, sums ? `${num(sums.average, digits)}${sums.slippage > 0.00005 ? ` (${percent(now.side === 'buy' ? sums.slippage : -sums.slippage)})` : ''}` : '–')
    text(figures[1].value, sums ? `$${num(sums.value)}` : '–')
    text(figures[2].name, takes === 1 ? `Taker fee ${num(FEES.taker * 100)} %` : takes === 0 ? `Maker fee ${num(FEES.maker * 100)} %` : 'Fee, partly as taker')
    text(figures[2].value, sums ? `$${num(sums.fee)}` : '–')
    text(figures[3].name, draft.side === 'buy' ? 'You pay' : 'You receive')
    text(figures[3].value, sums ? `$${num(sums.total)}` : '–')

    attr(price, 'aria-invalid', wrong?.field === 'price')
    attr(amount, 'aria-invalid', !isEmpty && wrong?.field === 'amount')
    submit.disabled = wrong !== null
    attr(submit, 'data-side', draft.side)
    text(submit, `${draft.side === 'buy' ? 'Buy' : 'Sell'} ${now.amount > 0 ? `${draft.amount} ` : ''}${symbol}`)
    const isError = wrong !== null && !(isEmpty && wrong.field === 'amount')
    note.classList.toggle('down', isError)
    text(note, isError ? wrong.text : message || (isEmpty ? 'Enter an amount, or press a price in the book.' : 'Simulated. Nothing is really traded.'))
  }

  return live(draw, { update(next) { draft = { ...EMPTY, .../** @type {Partial<Draft>} */ (next.panelState) }; draw() } })
}

/** A number as people type it: 1,250.5. NaN for everything else. @param {string} value */
const read = (value) => (/^\s*[\d,]*\.?\d*\s*$/.test(value) && /\d/.test(value) ? Number(value.replaceAll(',', '')) : NaN)
