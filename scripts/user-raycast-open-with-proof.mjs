// Reuse the existing owned action preview, theme, IPC and capture helpers; never launch a GUI here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareOpenActionPreview, openWithActionCommand, openActionMain, openActionRenderer } from './user-raycast-open-action-proof.mjs'
import { resolvePlaywrightBinding, validateState, pngDimensions } from './capture-tocktutor.mjs'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'
import { buildTailwindCss } from './tailwind.mjs'
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (path, data) => writeFileSync(path, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2)+'\n', { flag: 'wx', mode: 0o600 })
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); assert.ok(scope.sourceReadonlyPins.some(pin => pin.path === join(repo, 'scripts/user-raycast-proof-waits.mjs')), 'Freeze the Host proof wait helper'); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }

export async function prepareOpenWithPreview(root, scope) {
  check(scope)
  await prepareOpenActionPreview(root, { ...scope, applicationOpenActions: true })
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8')), command = join(root, 'command')
  writeFileSync(join(command, 'show.js'), openWithActionCommand(), { mode: 0o600 })
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  prepared.commandDigest = new UserRaycastInstall(join(root, 'open-with-metadata')).prepare(command, 'show').digest
  const renderer = await build({ stdin: { contents: openActionRenderer(false, 'application-open') + "\ndocument.body.dataset.proofMode='isolated-open-with-actions';", resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents, { mode: 0o600 })
  let html = readFileSync(join(prepared.scene, 'fixture.html'), 'utf8')
  html = html.replaceAll('Application Open Actions — Simulated Responses', 'Open With — Simulated Responses')
    .replace(/<p class="m-0 p-4 text-sm text-muted-foreground">[^<]*<\/p>/, '<p class="m-0 p-4 text-sm text-muted-foreground">Isolated Open With chooser. Application reads and opening responses are simulated; no files or applications are opened.</p>')
  html = html.replace('<body data-ds-dark-theme class="', '<body data-ds-dark-theme class="font-sans ')
  const fontCss = await buildTailwindCss(repo, [{ base: join(repo, 'src'), pattern: 'launcher.html', negated: false }])
  assert.ok(fontCss.includes('.font-sans'))
  writeFileSync(join(prepared.scene, 'theme.css'), readFileSync(join(prepared.scene, 'theme.css'), 'utf8')+'\n'+fontCss, { mode: 0o600 })
  writeFileSync(join(prepared.scene, 'fixture.html'), html, { mode: 0o600 })
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  prepared.inputPins = Object.keys(renderer.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })
  prepared.openWithActions = true; prepared.mode = 'isolated-open-with-actions'; prepared.nodePath = process.execPath
  prepared.projectionMethod = 'Actual first-party public OpenWith/legacy child, Manager and inert renderer; fake app metadata/open acknowledgements only, no actual OS app/file/clipboard/account operation, product Main or installed proof'
  const main = await build({ stdin: { contents: openActionMain(root, prepared, prepared.deadline), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), main.outputFiles[0].contents, { mode: 0o600 })
  prepared.mainInputPins = Object.keys(main.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })
  prepared.entrySha256 = hash(main.outputFiles[0].contents)
  prepared.commandPins = ['package.json', 'show.js'].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2)+'\n', { mode: 0o600 }); check(scope)
}

export async function captureOpenWithPreview(root, scope) {
  check(scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8')), plan = JSON.parse(readFileSync(join(root, 'capture-plan.json'), 'utf8'))
  assert.ok(prepared.openWithActions && plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid))
  const endpoint = new URL(plan.owned.cdpEndpoint)
  assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < prepared.deadline && prepared.deadline < scope.workEnd)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const errors = [], requests = [], captures = [], observations = [], proof = { scope: prepared.projectionMethod, owned: plan.owned, playwright: binding.proof, captures, errors, requests, observations, captureChecksPassed: false, cleanupPending: true, publication: false }
  let browser, page, cdp, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    timer = setTimeout(() => { void browser.close().catch(() => {}) }, Math.max(1, plan.captureDeadline - Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href
    page = browser.contexts().flatMap(context => context.pages()).find(page => page.url() === url); assert.ok(page, 'Only the returned owned fixture may be driven'); page.setDefaultTimeout(8000)
    page.on('pageerror', error => errors.push(String(error))); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('requestfailed', request => errors.push(request.failure()?.errorText))
    page.on('request', request => { if (!prepared.files.some(file => request.url() === pathToFileURL(join(prepared.scene, file.name)).href) && !request.url().startsWith('data:')) requests.push(request.url()) })
    cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); await page.reload({ waitUntil: 'load' })
    const button = title => page.getByRole('button', { name: title, exact: true })
    const snapshot = () => page.evaluate(() => window.fixtureProof.snapshot())
    const mode = value => page.evaluate(value => window.fixtureProof.lookup(value), value)
    const state = () => page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return { fontsReady: document.fonts.status === 'loaded', fontFamily: getComputedStyle(document.body).fontFamily, geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, mode: document.body.dataset.proofMode, route: location.pathname, text: document.body.innerText, node: typeof window.require, rows: [...document.querySelectorAll('[role="row"]')].map(row => ({ text: row.textContent, selected: row.getAttribute('aria-selected') })) } })
    const record = async phase => observations.push({ phase, state: await state(), host: await snapshot() })
    const capture = async name => {
      const visible = await state(); validateState(visible, { route: new URL(url).pathname, mode: prepared.mode, text: ['Open With', 'Simulated Responses'] })
      assert.equal(visible.node, 'undefined'); assert.ok(visible.fontFamily.includes('sans'), visible.fontFamily); for (const hidden of ['/Applications/', 'tockteam-fake-open-with-file', 'Private fixture lookup diagnostic']) assert.equal(visible.text.includes(hidden), false)
      const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'); assert.deepEqual(pngDimensions(png), [3024, 1898]); assert.ok(png.length <= 8*1024*1024)
      save(join(output, name), png); captures.push({ file: name, bytes: png.length, sha256: hash(png), pixels: pngDimensions(png), state: visible, geometryEmulated: true })
    }
    const rootCount = async count => { await button('Open With').waitFor(); await page.waitForFunction(count => [...document.querySelectorAll('[aria-label="Detail Metadata"] dl')].some(row => row.querySelector('dt')?.textContent === 'Callback Count' && row.querySelector('dd')?.textContent === String(count)), count) }
    const settled = async (succeeded, pending) => {
      assert.equal(pending.pending, true)
      const prior = pending.messages.filter(message => message.type === 'outcome')
      await waitForHostFunction(page, async ({ prior, calls, succeeded }) => {
        const current = await window.fixtureProof.snapshot()
        const outcomes = current.messages.filter(message => message.type === 'outcome')
        return !current.pending && current.calls === calls && outcomes.length === prior.length + 1
          && JSON.stringify(outcomes.slice(0, prior.length)) === JSON.stringify(prior)
          && outcomes.at(-1)?.succeeded === succeeded
      }, { prior, calls: pending.calls, succeeded }, plan.captureDeadline)
    }
    const respond = async (accepted, callbackSucceeded) => {
      const pending = await snapshot()
      assert.equal(pending.pending, true)
      await page.evaluate(accept => accept ? window.fixtureProof.succeed() : window.fixtureProof.fail(), accepted)
      await settled(callbackSucceeded, pending)
    }
    await page.locator('[data-user-raycast-action="open"]').click(); await rootCount(0)
    await button('Open With').focus(); await button('Open With').press('Meta+Shift+o'); await button('Back').waitFor()
    await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).lookupPending, undefined, plan.captureDeadline); await page.locator('[data-slot="collection-loading"]').filter({ hasText: 'Loading…' }).waitFor({ state: 'visible' })
    assert.equal((await snapshot()).calls, 0); await record('loading-no-native-effect'); await mode('ready')
    await button('Open With Cobalt Editor').waitFor(); await capture('open-with-chooser.png')
    const search = page.getByRole('searchbox', { name: 'Search Extension', exact: true }); assert.equal(await search.getAttribute('placeholder'), 'Search Applications…'); await search.fill('Saffron'); await button('Open With Saffron Notes').waitFor(); await button('Open With Cobalt Editor').waitFor({ state: 'hidden' }); await search.fill(''); await button('Open With Cobalt Editor').waitFor()
    await button('Back').click(); await rootCount(0)
    await button('Legacy Open With').click(); await button('Open With Saffron Notes').waitFor(); await button('Open With Saffron Notes').press('Enter')
    await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).pending, undefined, plan.captureDeadline); assert.equal((await snapshot()).calls, 1)
    await respond(false, false); await page.getByRole('alert').filter({ hasText: 'Fixture Application Opening Unavailable' }).waitFor(); await record('opening-refused-no-callback')
    await button('Open With Saffron Notes').click(); await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).pending, undefined, plan.captureDeadline); await respond(true, true)
    await button('Back').click(); await rootCount(1); await record('legacy-accepted-original-path-and-root-preserved')
    await button('Callback Error').click(); await button('Open With Cobalt Editor').click(); await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).pending, undefined, plan.captureDeadline); await respond(true, false); await page.getByRole('alert').filter({ hasText: 'Open With Callback Failed' }).waitFor(); assert.equal((await snapshot()).calls, 3)
    await button('Back').click(); await rootCount(1); await mode('fail'); await button('Open With').click(); await page.getByText('Applications Unavailable', { exact: true }).waitFor(); await capture('open-with-error.png'); await record('private-lookup-error-sanitized')
    await mode('ready'); await button('Try Again').click(); await button('Open With Cobalt Editor').waitFor(); await record('lookup-recovered-without-an-open')
    await button('Back').click(); await rootCount(1); await mode('empty'); await button('Open With').click(); await page.getByText('No Applications Found', { exact: true }).waitFor(); assert.equal((await snapshot()).calls, 3); await record('empty-without-fabricated-success')
    await button('Back').click(); await rootCount(1); await mode('ready'); await button('Open With').click(); await button('Open With Cobalt Editor').waitFor(); await capture('open-with-recovered.png')
    assert.deepEqual(errors, []); assert.deepEqual(requests, []); assert.deepEqual((await snapshot()).errors, [])
    proof.captureChecksPassed = true; proof.nativeCalls = 0; proof.fakeOpeningRequests = 3
  } catch (error) { proof.failure = String(error) }
  finally {
    if (page) try { await page.evaluate(async () => { await window.fixtureProof.closeOwner(); window.openActionProof.dispose() }); proof.managerClosed = true } catch (error) { proof.cleanupFailure = String(error); proof.captureChecksPassed = false }
    clearTimeout(timer); await cdp?.detach().catch(error => errors.push(String(error))); await browser?.close().catch(error => errors.push(String(error))); check(scope)
    proof.captureChecksPassed = proof.captureChecksPassed && errors.length === 0 && requests.length === 0; save(join(output, 'proof.json'), proof)
  }
  console.log(JSON.stringify({ output, captureChecksPassed: proof.captureChecksPassed, failure: proof.failure, cleanupPending: true })); if (!proof.captureChecksPassed) process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [operation, root] = process.argv.slice(2), scope = JSON.parse(readFileSync(join(root, 'scope.json'), 'utf8'))
  assert.ok(['prepare', 'capture'].includes(operation))
  try { if (operation === 'prepare') await prepareOpenWithPreview(root, scope); else await captureOpenWithPreview(root, scope) } finally { stop() }
}
