import { attr, h, list, text } from '../../shell/dom.js'
import { num, percent, short, tone } from '../../shell/format.js'
import { live, market } from '../desk.js'

/** @import { PanelFactory } from '@dockista/dom' */
/** @import { Holding } from '../market.js' */

/** @type {PanelFactory} */
export default function balances(el) {
  const body = h('tbody')
  const show = list(body, (/** @type {Holding} */ { symbol, name }) => {
    const [amount, free, locked, price, change, value, share] = ['num', 'num wide-1', 'num muted wide-2', 'num wide-1', 'num wide-0', 'num strong', 'num'].map((kind) => h('td', { class: kind }))
    const meter = h('span.meter', {}, h('i'))
    const part = h('span.mono')
    share.className = 'num wide-2'
    share.append(meter, part)
    const isCoin = symbol !== 'USD'
    const label = h('span', {}, h('strong', {}, symbol), h('small.muted', {}, name))
    const row = h('tr', {}, h('td', {}, isCoin ? h('button.asset', { type: 'button', title: `Show ${name}`, onclick: () => market.select(symbol) }, label) : h('span.asset', {}, label)), amount, free, locked, price, change, value, share)
    const { digits, lot } = market.get(symbol)
    const places = isCoin ? Math.min(lot, 4) : 2
    return {
      el: row,
      update(/** @type {Holding} */ item) {
        text(amount, num(item.amount, places))
        text(free, num(item.amount - item.locked, places))
        text(locked, item.locked ? num(item.locked, places) : '–')
        text(price, isCoin ? num(item.price, digits) : '1.00')
        text(change, isCoin ? percent(item.change) : '–')
        change.className = `num wide-0 ${isCoin ? tone(item.change) : 'muted'}`
        text(value, `$${item.value >= 1e6 ? short(item.value, 2) : num(item.value, 0)}`)
        attr(meter, '--share', item.share.toFixed(3))
        text(part, `${num(item.share * 100, 1)} %`)
        attr(row, 'aria-current', market.selected().symbol === symbol)
      },
    }
  }, (item) => item.symbol)
  /** @param {string} name @param {string} [kind] */
  const head = (name, kind = 'num') => h('th', { scope: 'col', class: kind }, name)
  el.append(h('div.scroll.panel', {}, h('table.data', {}, h('thead', {}, h('tr', {},
    head('Asset', ''), head('Amount'), head('Available', 'num wide-1'), head('In orders', 'num wide-2'), head('Price', 'num wide-1'), head('24 h', 'num wide-0'), head('Value'), head('Share', 'num wide-2'))), body)))

  return live(() => show(market.portfolio().rows))
}
