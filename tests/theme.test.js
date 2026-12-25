import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const css = readFileSync(join(import.meta.dirname, '../src/spot/theme.css'), 'utf8')

/** @param {string} hex */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

for (const theme of ['dark', 'light']) {
  test(`text can be read in ${theme}`, () => {
    const block = css.split(`[data-theme='${theme}']`)[1].split('}')[0]
    const colors = Object.fromEntries([...block.matchAll(/--([\w-]+): (#\w{6});/g)].map(([, name, value]) => [name, value]))
    const pairs = [
      ...['text', 'text-2', 'text-3', 'up', 'down', 'warn', 'accent-text'].map((name) => [name, 'card']),
      ['text', 'thumb'], ['text', 'line-strong'], ['text-2', 'well'], ['text-2', 'hover'], ['text-3', 'well'], ['text-2', 'bg'], ['up', 'bg'], ['down', 'bg'], ['on-accent', 'accent'], ['card', 'up'], ['card', 'down'],
    ]
    for (const [front, back] of pairs) {
      const [light, dark] = [luminance(colors[front]), luminance(colors[back])].sort((a, b) => b - a)
      const contrast = (light + 0.05) / (dark + 0.05)
      assert.ok(contrast >= 4.5, `${front} on ${back} is ${contrast.toFixed(2)}`)
    }
  })
}
