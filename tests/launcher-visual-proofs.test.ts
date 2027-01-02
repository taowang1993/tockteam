import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const scripts = new URL('../scripts/', import.meta.url)
const source = (file: string) => readFileSync(new URL(file, scripts), 'utf8')

for (const [name, factory, files] of [
  ['first-use-browser', 'firstUseScene', ['built-in-dark.png', 'built-in-light.png', 'extensions-dark.png', 'extensions-light.png']],
  ['preference-keyboard', 'preferenceKeyboardScene', []],
] as const) {
  test(`bundled ${name} uses the shared isolated browser without a second launcher`, async () => {
    const path = `trusted-raycast-${name}-proof.mts`
    // Never import the old self-launching tools when checking the migration.
    assert.equal(/node:child_process|node:http|process\.kill|playwright-cli|mkdtemp/.test(source(path)), false)
    assert.ok(source('user-raycast-submenu-browser-proof.mjs').includes(`./${path}`))
    const scene = (await import(new URL(path, scripts).href))[factory]('/sample/captures')
    assert.deepEqual([...scene.files].sort(), files)
    assert.ok(scene.source.includes('src/'))
    assert.ok(scene.check.includes('pageerror') && scene.check.includes('console'))
    assert.ok(scene.check.includes('1512') && scene.check.includes('949') && scene.check.includes('devicePixelRatio'))
    assert.ok(scene.check.includes('location.pathname') && scene.check.includes('tockteamSkin'))
    for (const file of files) assert.ok(scene.check.includes(JSON.stringify(join('/sample/captures', file))))
  })
}
