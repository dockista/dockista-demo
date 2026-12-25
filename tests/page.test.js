import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const root = join(import.meta.dirname, '..')
const page = readFileSync(join(root, 'index.html'), 'utf8').replaceAll('\r\n', '\n')
const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(page)?.[1] ?? ''

test('the policy allows exactly the import map of the page', () => {
  const hash = `'sha256-${createHash('sha256').update(map).digest('base64')}'`
  assert.ok(page.includes(hash), `Put ${hash} into the Content-Security-Policy of index.html`)
  assert.ok(!page.includes('unsafe-'))
})

test('the import map leads to files that exist, for every package that is imported', () => {
  const imports = /** @type {Record<string, string>} */ (JSON.parse(map).imports)
  for (const path of Object.values(imports)) if (path.startsWith('./')) assert.ok(existsSync(join(root, path)), path)
  for (const folder of ['src', 'node_modules/@dockista']) {
    for (const file of readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.js'))) {
      for (const [, name] of readFileSync(join(root, folder, file), 'utf8').matchAll(/^(?:import|export|\}) .*from ['"](@[^'"]+)['"]/gm)) assert.ok(imports[name], `${name} in ${file}`)
    }
  }
})
