import { h } from './dom.js'

/**
 * @typedef {object} Picture
 * @property {CanvasRenderingContext2D} ctx
 * @property {number} width
 * @property {number} height
 * @property {{ x: number, y: number } | null} pointer Where the mouse or the arrow keys point at.
 * @property {(name: string) => string} color A colour of the theme, for example `color('up')`.
 */

/** Canvases that are gone are forgotten by themselves. @type {WeakMap<Element, () => void>} */
const paints = new WeakMap()
const resized = new ResizeObserver((entries) => entries.forEach((e) => paints.get(e.target)?.()))
new MutationObserver(() => document.querySelectorAll('canvas').forEach((c) => paints.get(c)?.()))
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

/**
 * A canvas that is sharp on every screen and always as large as its place.
 *
 * With `keyStep` it has a pointer: the mouse, or the left and right arrow keys that go so many
 * pixels at a time.
 * @param {(picture: Picture) => void} draw Draws everything. Called with every new size, theme and pointer.
 * @param {{ label: string, keyStep?: () => number, [attribute: string]: any }} options
 */
export function createCanvas(draw, { label, keyStep, ...props }) {
  /** @type {Picture['pointer']} */
  let pointer = null
  const el = h('canvas', { role: 'img', 'aria-label': label, ...(keyStep ? { tabindex: 0, class: 'crosshair' } : {}), ...props })

  function paint() {
    const { clientWidth: width, clientHeight: height } = el
    const ctx = el.getContext('2d')
    if (!ctx || !width || !height) return
    const ratio = devicePixelRatio
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)]
    if (el.width !== w || el.height !== h) Object.assign(el, { width: w, height: h })
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const style = getComputedStyle(el)
    ctx.font = `11px ${style.fontFamily}`
    ctx.globalAlpha = 1
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    draw({ ctx, width, height, pointer, color: (name) => style.getPropertyValue(`--${name}`) })
  }

  if (keyStep) {
    /** @param {Picture['pointer']} next */
    const point = (next) => { pointer = next; paint() }
    el.addEventListener('pointermove', (e) => point({ x: e.offsetX, y: e.offsetY }))
    el.addEventListener('pointerleave', () => point(null))
    el.addEventListener('blur', () => point(null))
    el.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
      if (!step) return
      e.preventDefault()
      const x = (pointer?.x ?? el.clientWidth / 2) + step * keyStep()
      point({ x: Math.max(0, Math.min(el.clientWidth, x)), y: pointer?.y ?? el.clientHeight / 2 })
    })
  }
  paints.set(el, paint)
  resized.observe(el)
  return { el, paint }
}

/**
 * Recent prices as one line.
 * @param {() => { values: readonly number[], tone: string }} read
 */
export function spark(read) {
  return createCanvas(({ ctx, width, height, color }) => {
    const { values, tone } = read()
    const low = Math.min(...values)
    const range = Math.max(...values) - low || 1
    ctx.beginPath()
    values.forEach((v, i) => ctx.lineTo((i / (values.length - 1)) * width, height - 3 - ((v - low) / range) * (height - 6)))
    ctx.strokeStyle = color(tone)
    ctx.lineWidth = 1.25
    ctx.lineJoin = 'round'
    ctx.stroke()
  }, { label: 'Last 24 hours' })
}
