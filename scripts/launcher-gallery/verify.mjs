// Run the local page through an isolated playwright-cli session. No server or app installation.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import { promisify } from 'node:util'
import { focusProofDescendants } from '../trusted-raycast-focus-proof-client.ts'
import { graphReviewProcessIdentity, readGraphReviewProcessSnapshot, selectObservedGraphReviewProcesses } from '../tocktutor-graph-review-processes.mjs'
import { checkPNG, digest } from './build.mjs'

const run = promisify(execFile)
export const proofNames = ['added-dark', 'linear-dark', 'permissions-light', 'mac-dark', 'comparison-dark']

async function review(page, url, expected) {
  const errors = []
  const check = (ok, label) => { if (!ok) throw Error(label) }
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text().slice(0,140)) })
  page.on('requestfailed', request => {
    if (!request.failure()?.errorText.includes('ABORTED')) errors.push(request.url().split('/').pop())
  })
  page.on('request', request => { if (!request.url().startsWith('file:')) errors.push('External request') })
  await page.goto(url)
  const search = page.locator('#search')
  const count = () => page.locator('article').count()
  const view = mode => page.locator('[data-view="' + mode + '"]').click()
  const open = async key => {
    const selector = 'nav a[data-key="' + key + '"]'
    await page.locator(selector).click()
    await page.locator(selector + '[aria-current]').waitFor()
  }
  const geometry = async () => page.evaluate(() => ({
    width: innerWidth, height: innerHeight, scale: devicePixelRatio,
    scheme: getComputedStyle(document.documentElement).colorScheme,
    skin: document.documentElement.dataset.tockteamSkin ?? null,
    section: location.hash.slice(1), mode: document.querySelector('#theme').value,
    total: document.querySelectorAll('article').length,
    layout: document.querySelector('[data-view][aria-pressed=true]').dataset.view,
  }))
  const proof = {}
  async function capture(name, section, state, theme = 'dark', layout = 'grid') {
    await page.mouse.move(3, 2)
    const visible = await page.evaluate(async id => {
      await document.fonts.ready
      const frames = [...document.querySelectorAll('article img')].filter(img => {
        const bounds = img.closest('.frame').getBoundingClientRect()
        return bounds.bottom > 0 && bounds.top < innerHeight
      })
      await Promise.all(frames.map(img => img.decode()))
      return frames.some(img => img.closest('article').id === 'state-' + id)
    }, state)
    check(visible, 'Invisible state ' + state)
    const metrics = await geometry()
    check(metrics.width === 1512 && metrics.height === 949 && metrics.scale === 2, 'Viewport mismatch')
    check(metrics.skin === null && metrics.scheme === theme && metrics.mode === theme, 'Appearance mismatch')
    check(page.url() === url + '#' + section && metrics.section === section && metrics.layout === layout, 'Route mismatch')
    proof[name] = { ...metrics, state }
    await page.screenshot({ path: name + '.png', animations: 'disabled' })
  }
  check(await count() === expected.states, 'Wrong number of states')
  check(await page.locator('nav').evaluate(nav => nav.scrollHeight <= nav.clientHeight + 1), 'Sidebar needs scrolling at review size')
  check(await page.locator('.updated').getAttribute('datetime') === expected.date, 'Wrong review date')
  check((await geometry()).mode === 'dark', 'Dark mode did not follow the browser')
  await open('added')
  check(await count() === expected.added, 'Added states mismatch')
  await capture('added-dark', 'added', 'search-actions-filtered')
  await open('linear')
  check(await count() === expected.linear, 'Linear states mismatch')
  await capture('linear-dark', 'linear', 'linear-search-issues')
  await view('pair')
  check(await page.locator('.native').count() === 4, 'Missing menu shots')
  check(await page.locator('.native img').count() === 4, 'Native menus must have one appearance')
  check(await page.locator('article:not(.native) img').count() === 2 * (expected.linear - 4), 'Missing theme')
  await page.locator('.frame').first().click()
  const dialog = page.getByRole('dialog')
  check(await dialog.isVisible(), 'No preview dialog')
  const src = await page.locator('#large').getAttribute('src')
  await page.keyboard.press('ArrowRight')
  check(src !== await page.locator('#large').getAttribute('src'), 'Next preview did not change')
  await page.locator('#stage').click()
  check((await page.locator('#stage').getAttribute('aria-pressed')) === 'true', 'No zoom')
  await page.keyboard.press('Escape')
  check(!(await dialog.isVisible()) && await page.locator('.frame').first().evaluate(el => document.activeElement === el), 'Lost focus after preview')
  await open('mac-menus')
  check(await count() === expected.native && await page.locator('#theme').isHidden(), 'Native-only filter')
  check(await page.locator('[data-view="diff"]').isDisabled(), 'Unexpected native comparison')
  await capture('mac-dark', 'mac-menus', 'linear-unread-notifications')
  await page.locator('#state-mac-005-open button').click()
  check((await page.locator('#viewer-label').innerText()).includes('Dec 18, 2026'), 'Missing original menu date')
  await page.keyboard.press('Escape')
  await open('mac-permissions')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.locator('#theme').selectOption('light')
  check(await page.locator('article .source', { hasText: 'Message Preview' }).count() === 5, 'Unlabeled preview')
  await capture('permissions-light', 'mac-permissions', 'permission-finder-granted', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.locator('#theme').selectOption('dark')
  await open('changes')
  await view('pair')
  check(await count() === expected.changed, 'Changed states in either appearance')
  await view('diff')
  check(await count() === expected.changedDark, 'Unchanged dark screenshots in the comparison')
  if (expected.changedDark) {
    const first = (await page.locator('article').first().getAttribute('id')).slice(6)
    await capture('comparison-dark', 'changes', first, 'dark', 'diff')
  }
  await page.locator('#theme').selectOption('light')
  check(await count() === expected.changedLight, 'Unchanged light screenshots in the comparison')
  await page.locator('#theme').selectOption('dark')
  await page.locator('#period').selectOption('earlier')
  check(await count() === expected.earlierDark, 'Wrong changes for the older period')
  await page.locator('#period').selectOption('recent')
  await open('all')
  check(await count() === 153, 'December comparison mismatch')
  await page.locator('#period').selectOption('earlier')
  check(await count() === 151, 'Earlier comparison mismatch')
  await view('grid')
  await page.locator('#sidebar-toggle').click()
  await page.keyboard.press('/')
  check(await search.evaluate(input => document.activeElement === input), 'Search shortcut')
  for (const [term, id] of [['Copy Path','search-actions-filtered'],['Mark All as Read','linear-unread-notifications'],
    ['Choose File','overlay-preferences-multiple'],['Try Again','inputs-error'],['Paste in Active App','bundled-kaomoji-actions'],
    ['Brief Mode Options','bundled-can-i-use-brief'],['Selected Search Text','keyboard-search-selection']]) {
    await search.fill(term)
    check(await page.locator('#state-' + id).isVisible(), 'No matching result for ' + term)
  }
  await search.fill('does-not-exist')
  check(await page.locator('#empty').isVisible(), 'No empty view')
  await page.locator('#reset').click()
  check(await count() === expected.states, 'Reset failed')
  await open('extensions')
  for (const width of [1280, 1024, 820, 430, 375, 320]) {
    await page.setViewportSize({ width, height: 810 })
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal scrolling at ' + width)
  }
  await page.locator('#filter').selectOption('preferences')
  await page.waitForSelector('#state-overlay-preferences-single')
  await page.setViewportSize({ width: 1512, height: 949 })
  const decoded = await page.evaluate(async () => {
    const images = new Map()
    for (const s of states) {
      for (const item of [s.now,s.before,s.original]) for (const path of Object.values(item)) images.set(path, s)
    }
    // Limit peak memory even when the gallery contains hundreds of large desktop PNGs.
    const list = [...images]
    for (let i = 0; i < list.length; i += 4) {
      await Promise.all(list.slice(i, i+4).map(async ([path, s]) => {
        const img = new Image()
        img.src = path
        await img.decode()
        if (img.naturalWidth !== s.width * s.scale || img.naturalHeight !== s.height * s.scale) throw Error(path)
      }))
    }
    return list.length
  })
  check(decoded === expected.files, 'Missing referenced PNGs')
  check(!errors.length, errors.slice(0,4).join(' '))
  return { decoded, proof, errors }
}

export async function verifyGallery(dir, result) {
  const { files, states, output, date } = result
  const expected = {
    date, files: files.size, states: states.length,
    added: states.filter(s => !s.before.light).length, changed: states.filter(s => s.changed).length,
    changedDark: states.filter(s => s.before.dark && s.before.dark !== s.now.dark).length,
    changedLight: states.filter(s => s.before.light && s.before.light !== s.now.light).length,
    earlierDark: states.filter(s => s.original.dark && s.original.dark !== s.before.dark).length,
    native: states.filter(s => s.native).length, linear: states.filter(s => s.group === 'Linear').length,
  }
  await mkdir(dir, { mode: 0o700 })
  const profile = join(dir, 'profile')
  const config = join(dir, 'settings.json')
  const session = 'launcher-' + randomBytes(6).toString('hex')
  const observed = new Map()
  const snapshot = async () => {
    const all = await readGraphReviewProcessSnapshot()
    for (const row of all.filter(r => r.command.includes(session) || r.command.includes(profile))) {
      for (const owned of [row, ...focusProofDescendants(all, row.pid)]) observed.set(graphReviewProcessIdentity(owned), owned)
    }
    return all
  }
  const cli = async (...args) => {
    try {
      const { stdout } = await run('playwright-cli', ['-s=' + session, ...args], {
        cwd: dir, timeout: 100000, maxBuffer: 2 * 1024 * 1024,
      })
      if (stdout.includes('### Error')) throw Error(stdout.slice(0,600))
      return stdout
    } finally { await snapshot() }
  }
  await writeFile(config, JSON.stringify({ browser: {
    browserName: 'chromium', launchOptions: {
      headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
      args: ['--use-mock-keychain', '--disable-background-networking'],
    }, contextOptions: {
      viewport: { width: 1512, height: 949 }, deviceScaleFactor: 2,
      colorScheme: 'dark', reducedMotion: 'reduce', locale: 'en-US', offline: true,
    },
  } }), { flag: 'wx' })
  const url = pathToFileURL(join(output, 'tocklauncher.html')).href
  const code = 'async page => (' + review.toString() + ')(page,' + JSON.stringify(url) + ',' + JSON.stringify(expected) + ')'
  const checks = join(dir, 'verify.js')
  await writeFile(checks, code, { flag: 'wx' })
  const secure = rows => assert.ok(!rows.some(r => /\/SecurityAgent(?:\s|$)/u.test(r.command)), 'SecurityAgent is active')
  let proof
  try {
    secure(await snapshot())
    await cli('open', '--idle-timeout=120000', '--config=' + config, '--profile=' + profile)
    secure(await snapshot())
    assert.ok([...observed.values()].some(r => r.command.includes(profile) && r.command.includes('--use-mock-keychain')), 'Missing isolated browser')
    const stdout = await cli('run-code', '--filename=' + checks)
    proof = JSON.parse(stdout.split('### Result')[1].split('###')[0].trim())
    secure(await snapshot())
  } finally {
    if (observed.size) await cli('close').catch(() => undefined)
    const live = async () => selectObservedGraphReviewProcesses([...observed.values()], await snapshot())
    for (let i = 0; i < 30 && (await live()).length; i++) {
      if (i === 10 || i === 25) for (const row of await live()) {
        try { process.kill(row.pid, i === 10 ? 'SIGTERM' : 'SIGKILL') } catch (error) { if (error.code !== 'ESRCH') throw error }
      }
      await wait(100)
    }
    assert.equal((await live()).length, 0, 'The browser must stop')
  }
  for (const name of proofNames) {
    if (name === 'comparison-dark' && !expected.changedDark) continue
    const buffer = await readFile(join(dir, name + '.png'))
    const hash = digest(buffer)
    assert.deepEqual(checkPNG(buffer, hash, name), [3024,1898])
    proof.proof[name].sha256 = hash
  }
  return { ...expected, ...proof, session, pid: process.pid, retired: [...observed.values()].map(r => r.pid), remaining: [] }
}
