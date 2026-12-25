import { attr, h, list, segmented, text } from '../../shell/dom.js'
import { clock, num, quantity } from '../../shell/format.js'
import { live, market } from '../desk.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @import { Order } from '../market.js' */
/** @typedef {{ view: string, own: boolean }} State */

const STATUS = { open: ['Open', 'none'], partial: ['Partly filled', 'warn'], filled: ['Filled', 'up'], cancelled: ['Cancelled', 'none'] }

/** @type {PanelFactory} */
export default function orders(el, node, api) {
  /** @type {State} */
  let state = { view: 'Open', own: false, .../** @type {Partial<State>} */ (node.panelState) }
  /** @param {Partial<State>} change */
  const set = (change) => { state = { ...state, ...change }; api.setState(state); draw() }

  const view = segmented({ label: 'Show', options: ['Open', 'History'], value: state.view, onChange: (value) => set({ view: value }) })
  const own = h('input', { type: 'checkbox', onchange: () => set({ own: own.checked }) })
  const pair = h('span')
  const cancelAll = h('button.button.button--quiet.button--small', { type: 'button', onclick: () => market.cancel(shown) }, 'Cancel all')
  const body = h('tbody')
  const empty = h('p.empty')
  const show = list(body, row, (/** @type {Order} */ order) => order.id)
  /** @param {string} name @param {string} [kind] */
  const head = (name, kind = '') => h('th', { scope: 'col', class: kind }, name)
  el.append(h('div.panel', {},
    h('div.panel-head.wrap', {}, view.el, h('label.check', {}, own, pair), cancelAll),
    h('div.scroll', {}, h('table.data', {}, h('thead', {}, h('tr', {},
      head('Time', 'wide-2'), head('Pair'), head('Side'), head('Price', 'num'), head('Amount', 'num'), head('Value', 'num wide-3'), head('Filled', 'wide-2'), head('Status', 'wide-1'), h('th', { 'aria-label': 'Action' }))), body), empty)))

  /** @param {Order} order */
  const shown = (order) => market.isOpen(order) === (state.view === 'Open') && (!state.own || order.symbol === market.selected().symbol)

  /** @param {Order} order */
  function row({ id, time, symbol, side, price, amount }) {
    const { digits, lot } = market.get(symbol)
    const meter = h('span.meter', {}, h('i'))
    const filled = h('span.muted')
    const pill = h('span.pill')
    const cancel = h('button.button.button--quiet.button--small', { type: 'button', 'aria-label': `Cancel the order for ${amount} ${symbol}`, onclick: () => market.cancel((o) => o.id === id) }, h('span.wide-0', {}, 'Cancel'), h('span.narrow', {}, '×'))
    const el = h('tr', {},
      h('td.mono.muted.wide-2', {}, clock(time)),
      h('td', {}, h('button.link', { type: 'button', title: `Show ${symbol}`, onclick: () => market.select(symbol) }, symbol)),
      h('td', { class: side === 'buy' ? 'up' : 'down' }, side === 'buy' ? 'Buy' : 'Sell'),
      h('td.num', {}, num(price, digits)), h('td.num', {}, quantity(amount, lot)), h('td.num.wide-3', {}, `$${num(amount * price, 0)}`),
      h('td.wide-2', {}, meter, filled), h('td.wide-1', {}, pill), h('td.num', {}, cancel))
    return {
      el,
      /** @param {Order} order */
      update(order) {
        const share = order.filled / order.amount
        const [label, kind] = STATUS[order.status]
        attr(meter, '--share', share)
        text(filled, `${num(share * 100, 0)} %`)
        text(pill, label)
        pill.className = `pill pill--${kind}`
        cancel.hidden = !market.isOpen(order)
      },
    }
  }

  function draw() {
    const found = market.orders().filter(shown)
    show(found)
    view.set(state.view)
    own.checked = state.own
    const { symbol } = market.selected()
    text(pair, `Only ${symbol}`)
    cancelAll.hidden = state.view !== 'Open'
    cancelAll.disabled = found.length === 0
    empty.hidden = found.length > 0
    text(empty, `No ${state.view === 'Open' ? 'open' : 'earlier'} orders${state.own ? ` in ${symbol}` : ''}.`)
  }
  return live(draw, { update(next) { state = { ...state, .../** @type {Partial<State>} */ (next.panelState) }; draw() } })
}
