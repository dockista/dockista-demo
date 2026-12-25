// The few helpers the panels need instead of a framework. None of them ever parses HTML.

/**
 * Creates an element: h('button.row', { type: 'button', onclick: run }, 'Text', child).
 * `on…` adds a listener, `--name` sets a custom property, everything else is an attribute.
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K | `${K}.${string}`} tag
 * @param {Record<string, any>} [props]
 * @param {...(Node | string | null)} children
 * @returns {HTMLElementTagNameMap[K]}
 */
export function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split('.')
  const el = /** @type {HTMLElementTagNameMap[K]} */ (document.createElement(name))
  if (classes.length) el.className = classes.join(' ')
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value)
    else attr(el, key, value)
  }
  el.append(...children.filter((child) => child !== null))
  return el
}

/**
 * Sets an attribute or custom property, but only touches the document if it is a new value.
 * false and null remove an attribute, except for aria-* where false means something.
 * @param {HTMLElement} el @param {string} name @param {string | number | boolean | null} value
 */
export function attr(el, name, value) {
  if (name.startsWith('--')) {
    if (el.style.getPropertyValue(name) !== String(value)) el.style.setProperty(name, String(value))
  } else if (value === null || (value === false && !name.startsWith('aria-'))) el.removeAttribute(name)
  else {
    const next = value === true && !name.startsWith('aria-') ? '' : String(value)
    if (el.getAttribute(name) !== next) el.setAttribute(name, next)
  }
}

/** @param {Node} node @param {string} value */
export function text(node, value) {
  if (node.textContent !== value) node.textContent = value
}

/**
 * Keeps one element per item: new items get one, known ones are updated and moved, the others go.
 * @template T
 * @param {HTMLElement} parent
 * @param {(item: T) => { el: HTMLElement, update?: (item: T) => void }} create
 * @param {(item: T) => string | number} keyOf
 * @returns {(items: readonly T[]) => void}
 */
export function list(parent, create, keyOf) {
  /** @type {Map<string | number, { el: HTMLElement, update?: (item: T) => void }>} */
  const rows = new Map()
  return (items) => {
    const keys = new Set(items.map(keyOf))
    for (const [key, row] of rows) {
      if (keys.has(key)) continue
      row.el.remove()
      rows.delete(key)
    }
    items.forEach((item, i) => {
      const key = keyOf(item)
      let row = rows.get(key)
      if (!row) rows.set(key, (row = create(item)))
      if (parent.children[i] !== row.el) parent.insertBefore(row.el, parent.children[i] ?? null)
      row.update?.(item)
    })
  }
}

/**
 * One of a few options, as buttons beside each other.
 * @param {{ label: string, options: readonly string[], value: string, onChange: (value: string) => void, small?: boolean }} options
 */
export function segmented({ label, options, value, onChange, small = true }) {
  const buttons = options.map((option) => h('button', { type: 'button', 'aria-pressed': option === value, onclick: () => { set(option); onChange(option) } }, option))
  /** @param {string} next */
  const set = (next) => buttons.forEach((button, i) => attr(button, 'aria-pressed', options[i] === next))
  const el = h('div', { class: `segmented${small ? ' segmented--small' : ''}`, role: 'group', 'aria-label': label }, ...buttons)
  return { el, set }
}

/**
 * Up and down move the focus through the buttons of a list, so that only one of them is a stop for Tab.
 * @param {HTMLElement} el @param {string} selector
 */
export function arrowKeys(el, selector) {
  el.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step || !(e.target instanceof HTMLElement) || !e.target.matches(selector)) return
    const all = /** @type {HTMLElement[]} */ ([...el.querySelectorAll(selector)])
    const next = all[all.indexOf(e.target) + step]
    if (!next) return
    e.preventDefault()
    e.target.tabIndex = -1
    next.tabIndex = 0
    next.focus()
  })
}

const calm = matchMedia('(prefers-reduced-motion: reduce)')

/** Lights up a value that has just changed. @param {HTMLElement} el @param {boolean} up */
export function flash(el, up) {
  if (calm.matches) return
  el.animate([{ backgroundColor: `color-mix(in srgb, var(--${up ? 'up' : 'down'}) 32%, transparent)` }, { backgroundColor: 'transparent' }], { duration: 700, easing: 'ease-out' })
}
