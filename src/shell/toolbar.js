import { attr, h, segmented, text } from './dom.js'
import { icon } from './icons.js'

/**
 * The bar above the layout.
 * @param {import('./shell.js').Shell<any>} shell @param {string} name @param {...HTMLElement} children
 */
export function toolbar(shell, name, ...children) {
  const { history } = shell
  const keys = `${navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl'} K`
  /** @param {string} label @param {string} iconName @param {(at: HTMLElement) => void} run */
  const button = (label, iconName, run) =>
    h('button.icon-button', { type: 'button', title: label, 'aria-label': label, onclick: (/** @type {MouseEvent} */ e) => run(/** @type {HTMLElement} */ (e.currentTarget)) }, icon(iconName))
  const undo = button('Undo', 'undo', () => history.undo())
  const redo = button('Redo', 'redo', () => history.redo())
  const theme = button('', 'sun', () => shell.setTheme(shell.theme() === 'dark' ? 'light' : 'dark'))
  const workspaces = segmented({ label: 'Workspace', small: false, options: shell.workspaces, value: shell.workspace(), onChange: shell.openWorkspace })
  // Below the width where the buttons fit, the same choice is a list.
  const picker = h('select.select.bar__picker', { 'aria-label': 'Workspace', onchange: () => shell.openWorkspace(picker.value) },
    ...shell.workspaces.map((w) => h('option', {}, w)))

  const showHistory = () => {
    undo.disabled = !history.canUndo
    redo.disabled = !history.canRedo
  }
  const show = () => {
    const isDark = shell.theme() === 'dark'
    const label = isDark ? 'Light appearance' : 'Dark appearance'
    attr(theme, 'title', label)
    attr(theme, 'aria-label', label)
    theme.replaceChildren(icon(isDark ? 'sun' : 'moon') ?? '')
    workspaces.set(shell.workspace())
    picker.value = shell.workspace()
    text(document.querySelector('title') ?? document.head, `${shell.workspace()} – ${name} – dockista`)
  }
  // The renderer listens in the layout. The keys printed on the button should work everywhere.
  document.addEventListener('keydown', (e) => {
    const isInLayout = e.target instanceof Element && e.target.closest('.dk-root')
    if (isInLayout || e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
    e.preventDefault()
    shell.search()
  })

  history.subscribe(showHistory)
  shell.subscribe(show)
  showHistory()
  show()

  return h('header.bar', {},
    h('div.bar__side', {},
      h('div.brand', {}, h('img', { src: './public/icon.svg', alt: '', width: 22, height: 22 }), h('h1', {}, name)),
      h('button.search-button', { type: 'button', 'aria-label': `Find a panel ${keys}`, onclick: shell.search },
        icon('search', 14), h('span', {}, 'Find a panel'), ' ', h('kbd', {}, keys))),
    h('div', {}, workspaces.el, picker),
    h('div.bar__side.bar__side--end', {},
      ...children, undo, redo,
      button('Reset this workspace', 'reset', shell.resetWorkspace),
      h('span.divider'),
      button('Panels', 'plus', shell.openPanelMenu),
      theme))
}
