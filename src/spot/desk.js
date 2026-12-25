import { accordion } from '@dockista/dom'
import { createShell } from '../shell/shell.js'
import { createMarket } from './market.js'

/** @import { LayoutConfig, PanelNodeConfig, StackNodeConfig } from '@dockista/core' */
/** @import { PanelHandle } from '@dockista/dom' */

export const PANELS = {
  markets: { title: 'Markets', icon: 'list' },
  chart: { title: 'Chart', icon: 'chart' },
  depth: { title: 'Depth', icon: 'depth' },
  book: { title: 'Order book', icon: 'book' },
  trades: { title: 'Trades', icon: 'tape' },
  ticket: { title: 'Order entry', icon: 'ticket' },
  orders: { title: 'Orders', icon: 'check' },
  balances: { title: 'Balances', icon: 'wallet' },
  allocation: { title: 'Allocation', icon: 'donut' },
  value: { title: 'Portfolio value', icon: 'line' },
  funding: { title: 'Funding', icon: 'percent' },
  liquidations: { title: 'Liquidations', icon: 'bars' },
  activity: { title: 'Activity', icon: 'grid' },
}
/** @typedef {keyof typeof PANELS} PanelType */

/** @param {PanelType} type @param {Partial<PanelNodeConfig>} [extra] @returns {PanelNodeConfig} */
const panel = (type, extra = {}) => ({ type: 'panel', id: type, panelType: type, ...PANELS[type], ...extra })
/** @param {(PanelType | PanelNodeConfig)[]} panels @param {Partial<StackNodeConfig>} [extra] @returns {StackNodeConfig} */
const stack = (panels, extra = {}) => ({ type: 'stack', children: panels.map((p) => (typeof p === 'string' ? panel(p) : p)), ...extra })
/** @param {number} size @returns {{ size: number, unit: 'px' }} */
const px = (size) => ({ size, unit: 'px' })

/** @type {Record<string, LayoutConfig>} */
const workspaces = {
  Spot: {
    root: {
      type: 'row', sizes: [px(284), 1, px(256), px(292)],
      children: [
        stack(['markets'], { snap: true }),
        {
          type: 'column', sizes: [5, 2.6],
          children: [
            stack([panel('chart', { pinned: true }), 'depth'], { fill: true }),
            stack([panel('orders', { groupId: 'account' }), panel('balances', { groupId: 'account' }), 'activity'], { snap: true, groups: [{ id: 'account', title: 'Account', color: 'grey' }] }),
          ],
        },
        { type: 'column', sizes: [5, 4], children: [stack(['book']), stack(['trades'])] },
        { type: 'column', sizes: [1.92, 1], children: [stack(['ticket']), stack(['allocation'], { snap: true })] },
      ],
    },
    edges: { right: { size: 420, collapsed: true, autoHide: true, stack: stack(['funding', 'liquidations']) } },
  },
  Depth: {
    root: {
      type: 'row', sizes: [1, px(300), px(300)],
      children: [
        { type: 'column', sizes: [5, 4], children: [stack(['depth'], { fill: true }), { type: 'row', sizes: [1, 1], children: [stack(['liquidations'], { snap: true }), stack(['funding'], { snap: true })] }] },
        stack(['book']),
        { type: 'column', sizes: [1, 1.95], children: [stack(['trades']), stack(['ticket'])] },
      ],
    },
    edges: { left: { size: 300, collapsed: true, autoHide: true, stack: stack(['markets']) } },
  },
  Portfolio: {
    root: {
      type: 'row', sizes: [1, px(440)],
      children: [
        { type: 'column', sizes: [1, px(366)], children: [stack(['value'], { fill: true }), stack(['balances', 'orders'])] },
        stack(['allocation', 'funding', 'activity'], { id: 'side', mode: 'accordion', open: ['allocation', 'funding'] }),
      ],
    },
  },
  Focus: {
    root: stack([panel('chart', { pinned: true }), 'depth'], { fill: true }),
    floating: [{ x: 24, y: 128, width: 272, height: 520, root: stack(['book', 'trades']) }],
    edges: {
      left: { size: 300, collapsed: true, autoHide: true, stack: stack(['markets']) },
      right: { size: 300, collapsed: true, autoHide: true, stack: stack(['ticket', 'balances']) },
    },
  },
}

export const shell = createShell({
  id: 'spot', panels: PANELS, workspaces, theme: 'dark', features: [accordion()],
  createData() {
    const market = createMarket()
    market.start()
    return market
  },
})

export const market = shell.data

/** @type {Set<() => void>} */
const running = new Set()
// The market lives in the main window. It must not call a window that is gone.
if (shell.isChild) window.addEventListener('pagehide', () => running.forEach((stop) => stop()))

/**
 * The handle of a panel that shows live data: `draw` runs with every step of the market, but only
 * while somebody can see it.
 * @param {() => void} draw @param {PanelHandle} [more] @returns {PanelHandle}
 */
export function live(draw, more = {}) {
  /** @type {(() => void) | null} */
  let stop = null
  const pause = () => {
    if (!stop) return
    stop()
    running.delete(stop)
    stop = null
  }
  return {
    ...more,
    onVisible(visible) {
      pause()
      if (!visible) return
      running.add((stop = market.subscribe(draw)))
      draw()
    },
    dispose: pause,
  }
}
