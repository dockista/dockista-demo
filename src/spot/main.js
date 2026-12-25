import { h, text } from '../shell/dom.js'
import { num, percent, tone } from '../shell/format.js'
import { toolbar } from '../shell/toolbar.js'
import { market, shell } from './desk.js'
import activity from './panels/activity.js'
import allocation from './panels/allocation.js'
import balances from './panels/balances.js'
import book from './panels/book.js'
import chart from './panels/chart.js'
import depth from './panels/depth.js'
import funding from './panels/funding.js'
import liquidations from './panels/liquidations.js'
import markets from './panels/markets.js'
import orders from './panels/orders.js'
import ticket from './panels/ticket.js'
import trades from './panels/trades.js'
import value from './panels/value.js'

/** @type {Record<import('./desk.js').PanelType, import('@dockista/dom').PanelFactory>} */
const panels = { markets, chart, depth, book, trades, ticket, orders, balances, allocation, value, funding, liquidations, activity }
for (const [type, factory] of Object.entries(panels)) shell.renderer.registerPanel(type, factory)

// A popped-out window has mounted its panels already and needs nothing around them.
if (!shell.isChild) {
  const total = h('strong')
  const change = h('strong')
  const account = h('div.kpis', {}, h('div.kpi', {}, h('span', {}, 'Portfolio'), total), h('div.kpi', {}, h('span', {}, '24 hours'), change))
  const showAccount = () => {
    const portfolio = market.portfolio()
    text(total, `$${num(portfolio.total, 0)}`)
    text(change, percent(portfolio.change / (portfolio.total - portfolio.change)))
    change.className = tone(portfolio.change)
  }
  market.subscribe(showAccount)
  showAccount()

  const layout = h('main.layout')
  document.getElementById('root')?.append(toolbar(shell, 'Crypto', account), layout)
  shell.renderer.mount(layout, shell.engine)
}
