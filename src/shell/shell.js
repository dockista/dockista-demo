// The frame around every desk: engine, windows, workspaces, theme and undo. It knows nothing of
// the panels.
//
// The pop-out button opens the same page in a new window, so this runs once in each of them.
import { createHistory, createLayoutEngine, observeLayout, serialize, tryDeserialize } from '@dockista/core'
import {
  DEFAULT_TAB_MENU, addButton, announcer, compass, contextMenu, crossSplitters, doubleClicks, edges, floating, keyboard, pinnedTabs,
  openMenu, openPanelList, renameTabs, smartGuides, smoothTabs, splitterDrop, tabGroupItems, tabGroups, tabIcons, tabList,
} from '@dockista/dom'
import { createPopout, initPopoutChild, windowItems } from '@dockista/popout'
import { icon } from './icons.js'

/** @import { LayoutConfig, LayoutEngine, LayoutHistory, LayoutNode, PanelNode } from '@dockista/core' */
/** @import { DomRenderer, FeatureContext, RendererFeature } from '@dockista/dom' */
/** @import { Popout, PopoutChild } from '@dockista/popout' */

/** @typedef {'light' | 'dark'} Theme */
/** @typedef {{ title: string, icon: string }} PanelInfo */

/**
 * @template Data
 * @typedef {object} ShellOptions
 * @property {string} id Names the desk in localStorage.
 * @property {Record<string, PanelInfo>} panels
 * @property {Record<string, LayoutConfig>} workspaces The layouts to choose from. The first one is shown at the start.
 * @property {() => Data} createData The data all windows share. Only called in the main window.
 * @property {Theme} theme
 * @property {RendererFeature[]} [features]
 */

/**
 * @template Data
 * @typedef {object} Shell
 * @property {LayoutEngine} engine
 * @property {DomRenderer} renderer
 * @property {LayoutHistory} history
 * @property {Data} data
 * @property {boolean} isChild Whether this is a popped-out window, which shows only its panels.
 * @property {string[]} workspaces
 * @property {() => string} workspace
 * @property {(name: string) => void} openWorkspace
 * @property {() => void} resetWorkspace Puts the open workspace back to how it was delivered.
 * @property {(panelType: string) => void} openPanel Opens a panel, or shows it if it is open already.
 * @property {(at: HTMLElement) => void} openPanelMenu A menu of all panels at a button.
 * @property {() => void} search The search over all open panels.
 * @property {() => Theme} theme
 * @property {(theme: Theme) => void} setTheme
 * @property {(listener: () => void) => () => void} subscribe Called when the theme or the workspace has changed.
 */

const GAP = 6

/**
 * @template Data
 * @param {ShellOptions<Data>} options
 * @returns {Shell<Data>}
 */
export function createShell(options) {
  const { id, panels, workspaces } = options
  const names = Object.keys(workspaces)
  /** @param {string} name */
  const key = (name) => `dockista-demo:${id}:${name}`
  /** @type {Set<() => void>} */
  const listeners = new Set()
  const changed = () => { for (const listener of [...listeners]) listener() }

  // ---- windows

  /** @type {LayoutEngine} */
  let engine
  /** @type {Popout | null} */
  let popout = null
  /** @type {PopoutChild | null} */
  let child = null
  /** @type {FeatureContext} */
  let context

  /** @type {RendererFeature[]} */
  const features = [
    edges({ hoverDelay: 350 }),
    floating({ adjust: smartGuides({ snapTogether: true }) }),
    // In front of the compass, which refuses everything beside its fields.
    splitterDrop(),
    compass(),
    smoothTabs(),
    tabGroups(),
    tabList({ shortcut: 'Mod+K' }),
    pinnedTabs(),
    tabIcons((name) => icon(name)),
    renameTabs(),
    addButton((stack) => {
      const button = [...context.root.querySelectorAll('.dk-stack')].find((el) => el.getAttribute('data-node-id') === stack.id)?.querySelector('.dk-add')
      if (button instanceof HTMLElement) openPanelMenu(button, stack.id)
    }),
    // Keeps what the toolbar needs to open menus and the search.
    (own) => {
      context = own
      return { update() {}, destroy() {} }
    },
    doubleClicks(),
    crossSplitters(),
    keyboard(),
    announcer(),
    contextMenu({
      items: (panel, stack, context) => [
        ...DEFAULT_TAB_MENU, 'separator', ...tabGroupItems(panel, stack, context), 'separator', ...windowItems(popout ?? child, panel),
      ],
    }),
    ...(options.features ?? []),
  ]
  const renderer = { features, splitterSize: GAP, dragImage }

  child = initPopoutChild({ container: document.body, renderer })
  let current = read(key('workspace')) ?? names[0]
  if (!workspaces[current]) current = names[0]
  engine = child?.engine ?? createLayoutEngine(load(current))
  if (!child) popout = createPopout(engine, { whenBlocked: 'float', renderer })
  document.documentElement.classList.toggle('is-child', child !== null)

  // A popped-out window uses the data of the window that opened it. With data of its own it would
  // show other prices.
  const shared = /** @type {Window & { deskData?: Data }} */ (window)
  /** @type {Data} */
  const data = (child && window.opener?.deskData) || options.createData()
  shared.deskData = data

  // ---- workspaces, saved as they are left

  /** @param {string} name @returns {LayoutConfig} */
  function load(name) {
    try {
      const saved = JSON.parse(read(key(`layout:${name}`)) ?? 'null')
      if (saved && 'state' in tryDeserialize(saved)) return saved
    } catch {
      // Not JSON.
    }
    return workspaces[name]
  }

  const history = createHistory(engine, { userOnly: true })
  // Programmatic changes, such as opening a workspace, are not worth saving.
  if (!child) {
    const save = () => write(key(`layout:${current}`), JSON.stringify(popout?.serialize() ?? serialize(engine.getState())))
    observeLayout(engine, {
      layoutChanged: ({ origin }) => { if (origin) save() },
      // What the user sets in a panel is part of the layout, but not reported as a change of it.
      panelChanged: save,
    })
  }

  // ---- theme, the same in all windows

  let theme = /** @type {Theme | null} */ (read(key('theme'))) ?? options.theme
  const showTheme = () => { document.documentElement.dataset.theme = theme }
  showTheme()
  window.addEventListener('storage', (e) => {
    if (e.key !== key('theme') || !e.newValue) return
    theme = /** @type {Theme} */ (e.newValue)
    showTheme()
    changed()
  })

  // ---- panels

  const allPanels = () => {
    /** @type {PanelNode[]} */
    const found = []
    /** @param {LayoutNode | null} node */
    const visit = (node) => {
      if (!node) return
      if (node.type === 'panel') found.push(node)
      else node.children.forEach(visit)
    }
    const state = engine.getState()
    ;[state.root, ...state.floating.map((g) => g.root), ...Object.values(state.edges).map((e) => e.stack)].forEach(visit)
    return found
  }

  /** @param {string} panelType @param {string} [stackId] */
  function openPanel(panelType, stackId) {
    const open = allPanels().find((p) => p.panelType === panelType)
    if (open) {
      const stack = engine.getParent(open.id)
      if (stackId && stack?.id !== stackId) engine.dispatch({ type: 'moveNode', sourceId: open.id, targetId: stackId, position: 'tab', origin: 'user' })
      else if (stack) engine.dispatch({ type: 'setActivePanel', stackId: stack.id, panelId: open.id, origin: 'user' })
      engine.dispatch({ type: 'focusPanel', nodeId: open.id, origin: 'user' })
      engine.flush()
      // In an area that is folded away a click on the tab is what shows it.
      const tabs = /** @type {NodeListOf<HTMLElement>} */ (context.root.querySelectorAll('.dk-edge--closed .dk-tab'))
      ;[...tabs].find((tab) => tab.dataset.tabPanel === open.id)?.click()
      return
    }
    engine.dispatch({
      type: 'addPanel', origin: 'user',
      targetId: stackId ?? engine.getState().root?.id ?? '', position: stackId ? 'tab' : 'right', size: stackId ? undefined : 0.5,
      panel: { panelType, ...panels[panelType] },
    })
  }

  /**
   * All panels of the desk, for the + button of a stack and the one in the toolbar.
   * @param {HTMLElement} at @param {string} [stackId]
   */
  function openPanelMenu(at, stackId) {
    const open = new Set(allPanels().map((p) => p.panelType))
    openMenu(
      Object.entries(panels).map(([panelType, info]) => ({
        label: info.title,
        icon: () => /** @type {SVGSVGElement} */ (icon(info.icon)),
        checked: open.has(panelType),
        run: () => openPanel(panelType, stackId),
      })),
      { label: 'Panels', at, container: context.root },
    )
  }

  return {
    engine, history, data,
    renderer: /** @type {Popout | PopoutChild} */ (child ?? popout).renderer,
    isChild: child !== null,
    workspaces: names,
    workspace: () => current,
    openWorkspace(name) {
      if (name === current || !workspaces[name]) return
      current = name
      write(key('workspace'), name)
      engine.dispatch({ type: 'loadLayout', config: load(name) })
      changed()
    },
    resetWorkspace() {
      remove(key(`layout:${current}`))
      engine.dispatch({ type: 'loadLayout', config: workspaces[current] })
    },
    openPanel,
    openPanelMenu,
    search: () => openPanelList(context, 1),
    theme: () => theme,
    setTheme(next) {
      theme = next
      write(key('theme'), next)
      showTheme()
      changed()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

/**
 * What follows the pointer: a small card per dragged panel.
 * @param {readonly PanelNode[]} dragged
 */
function dragImage(dragged) {
  if (dragged.length === 0) return undefined
  const el = document.createElement('div')
  el.className = 'drag-card'
  for (const panel of dragged) {
    const line = document.createElement('div')
    line.append(icon(panel.icon ?? '') ?? '', panel.title)
    el.append(line)
  }
  return el
}

// Storage can be blocked or full. Then nothing is remembered.
/** @param {string} key */
function read(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
/** @param {string} key @param {string} value */
function write(key, value) {
  try { localStorage.setItem(key, value) } catch { /* see above */ }
}
/** @param {string} key */
function remove(key) {
  try { localStorage.removeItem(key) } catch { /* see above */ }
}
