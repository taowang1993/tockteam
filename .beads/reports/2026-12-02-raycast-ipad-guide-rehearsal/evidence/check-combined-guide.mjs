import assert from 'node:assert/strict'
import childProcess, { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, syncBuiltinESMExports } from 'node:module'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { chromium } from '/Users/taowang/Library/pnpm/store/v11/links/@/playwright-core/1.64.0-alpha-1790635538000/70d0f1f8762c8b1934f02393382c2719914d9137e05b3daf770e4c8ba223e2ac/node_modules/playwright-core/index.mjs'

const root = import.meta.dirname
const repo = '/Users/taowang/projects/tockteam'
const source = '/private/var/tmp/tockteam-release-dd11.noindex-ZsddTOX5/source'
const stage = '/private/var/tmp/tockteam-ipad-combined-picker-dd11.noindex-NBPC3uSD'
const product = 'dd11354723cf4b282018cb9ebcc55b3812a851d5'
const state = '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/live-execution-state.json'
const stateDigest = '37a48595aceb9550fef2a2994a52f0bba7aaca3ae374a93d0aa80044c003d2aa'
const browserExecutable = '/Users/taowang/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'
const sha = data => hash('sha256', data)

function read(path, digest) {
  assert.equal(realpathSync(path), path)
  const before = lstatSync(path, { bigint: true })
  const bytes = readFileSync(path)
  const after = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && before.uid === BigInt(process.getuid()))
  for (const key of ['ino', 'dev', 'size', 'mtimeNs', 'ctimeNs']) assert.equal(after[key], before[key], path)
  if (digest) assert.equal(sha(bytes), digest, path)
  return bytes
}
const from = reference => read(reference.path, reference.sha256)
const json = reference => JSON.parse(from(reference))
const runtime = () => JSON.parse(read(state, stateDigest))
const current = runtime()
const target = current.currentCombinedIpadFocusDD11
assert.equal(current.guiLive, false)
assert.deepEqual([target.product, target.appLaunched, target.copyClaimed], [product, false, false])
const verified = json(target.stage)
const liveFixture = json(verified.manifest)
const preparedMarker = join(dirname(liveFixture.installationReference.path), 'prepared-installation.claimed')
assert.equal(existsSync(preparedMarker), false)
assert.equal(verified.product, product)
assert.equal(dirname(target.guide.path), stage)
from(target.guide)
const rehearsalGuide = {path:join(root,'keyboard-focus-on-ipad-rehearsed.md'), sha256:'d05dd69a9e1f1cbf67193d8db3f80cf1c04f94ab05884721b019822304b51fe2'}
assert.match(from(rehearsalGuide).toString(),/Press \*\*Esc\*\* twice/u)
const preparedFiles = new Map(liveFixture.fixture.filter(entry => entry.kind === 'file').map(entry => {
  assert.ok(['package.json', 'session.js'].includes(entry.path))
  return [entry.path, read(join(liveFixture.root, 'first-party-command', entry.path), entry.sha256)]
}))
assert.deepEqual([...preparedFiles.keys()].sort(), ['package.json', 'session.js'])
const bundleReceipt = json(target.package)
const originalSigned = json(bundleReceipt.release)
assert.deepEqual([originalSigned.product, originalSigned.signatureVerified, originalSigned.launched], [product, true, false])
const bundle = bundleReceipt.package
assert.equal(bundle.privateApp, verified.source)
assert.equal(bundle.asarSha256, originalSigned.archive.sha256)
read(bundle.asarPath, bundle.asarSha256)
const requires = createRequire(join(source, 'package.json'))
const asar = createRequire(requires.resolve('electron-builder'))('@electron/asar')
const files = new Map()
const bindings = []
for (const name of ['launcher.html','launcher.css','launcher.js']) {
  const member = 'dist/' + name
  const body = asar.extractFile(bundle.asarPath, member)
  assert.equal(sha(body), asar.statFile(bundle.asarPath, member).integrity.hash)
  files.set('/' + name, { body, contentType: { html: 'text/html', css: 'text/css', js: 'text/javascript' }[name.split('.').pop()] + '; charset=utf-8' })
  bindings.push({member, sha256: sha(body), bytes: body.length})
}
const resources = join(bundle.privateApp, 'Contents', 'Resources')
for (const member of ['dist/user-raycast/api.mjs','dist/user-raycast/child.mjs','dist/trusted-raycast/artifact.tar']) {
  const body = read(join(resources, 'app.asar.unpacked', member))
  const canonical = read(join(originalSigned.app, 'Contents', 'Resources', 'app.asar.unpacked', member))
  assert.equal(sha(body), sha(canonical))
  bindings.push({member, sha256: sha(body), bytes: body.length})
}
const workerNode = join(resources, 'node-runtime/bin/node')
const nodeSha = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
read(workerNode, nodeSha)
read(browserExecutable, 'b1d31c829102c02c86f7d2613e9a6e561aae24fb378589a8d34361100a624a36')
const sourcePaths = ['src', 'plugins/skins/src', 'tests/fixtures/user-raycast-child-retirement.ts']
function verifySource() {
  const rows = execFileSync('/usr/bin/git', ['ls-tree', '-rz', product, '--', ...sourcePaths], {cwd: repo, timeout: 10000})
    .toString().split('\0').filter(Boolean)
  assert.ok(rows.length > 450)
  for (const row of rows) {
    const match = /^100(?:644|755) blob ([a-f0-9]{40})\t(.+)$/u.exec(row)
    assert.ok(match, row)
    const bytes = read(join(source, match[2]))
    assert.equal(hash('sha1', Buffer.concat([Buffer.from('blob ' + bytes.length + '\0'), bytes])), match[1], match[2])
  }
  return {files: rows.length, sha256: sha(rows.join('\0'))}
}
const sourceBinding = verifySource()
const moduleAt = name => import(join(source, 'src', name + '.ts'))
const { UserRaycastInstall } = await moduleAt('user-raycast-install')
const { UserRaycastManager } = await moduleAt('user-raycast-manager')
const { parseLauncherSurfaceSettings } = await moduleAt('launcher-contract')
const { userRaycastAlertDocument } = await moduleAt('user-raycast-alert-document')
const { bindUserRaycastAlert } = await moduleAt('user-raycast-alert-renderer')
const { observeSpawnedChildren } = await import(join(source, 'tests/fixtures/user-raycast-child-retirement.ts'))
const confirmationObserver = '/private/var/tmp/tockteam-ipad-combined-focus-dd11.noindex-OR6Us40A/confirmation-focus-observer.mjs'
read(confirmationObserver, '901efe2cd5f0f6bd8083e7e019a660b2b9c03709d8eb4d4cbf9036fdf68dead8')
const dateObserver = join(stage, 'date-focus-observer.mjs')
read(dateObserver, 'fd475cbdfa7d63137543f3f20ca8bb819dad8ec6b0f1b3acf4f6dddf0fae529b')
from(target.pickerObserver)
const pickerWitness = {path:join(root,'picker-keyboard-observer.mjs'), sha256:'31044c1f46bb5c3edc83b1bd299efe43e10c631a49d3c5cb088e5e5d6530b410'}
from(pickerWitness)
const { observeOwnedConfirmationFocus } = await import(confirmationObserver)
const { attachDateFocusObserver, dateFocusSteps, dateFocusRepeatStep } = await import(dateObserver)
const { attachPickerKeyboardObserver } = await import(pickerWitness.path)

const origin = 'http://127.0.0.1:18754'
const theme = {mode:'dark', skinId:null, revision:1}
const answerExpected = { confirmed:false, remember:true }
const focusIs = locator => locator.evaluate(node => node === document.activeElement)
async function poll(predicate, label, timeout = 4800) {
  const end = performance.now() + timeout
  while (performance.now() < end) {
    if (await predicate()) return
    await delay(20)
  }
  throw Error('Did not observe ' + label)
}
async function tabTo(page, target, direction = 'Tab') {
  for (let n=0; n<36; n++) {
    if (await focusIs(target)) return n
    await page.keyboard.press(direction)
  }
  throw Error('Tab could not reach ' + target)
}
async function watchPickerState(locator, expectedKey) {
  await locator.evaluate((input,key) => {
    const describe = () => {
      const control = input.closest('[data-slot="form-picker"]')
      return {focused:document.activeElement===input, documentFocused:document.hasFocus(), value:input.value, disabled:input.disabled,
        open:input.getAttribute('aria-expanded'), activeOption:document.getElementById(input.getAttribute('aria-activedescendant'))?.textContent,
        tags:[...control.querySelectorAll('[data-slot="form-picker-tag"] button')].map(node=>node.getAttribute('aria-label'))}
    }
    const witness = {before:describe(),after:[],focus:[]}
    window.guidePickerDiagnostics ??= {}
    window.guidePickerDiagnostics[input.getAttribute('aria-label')] = witness
    const record = event => {
      if(event.key!==key || event.target!==input) return
      document.removeEventListener('keydown',record,true)
      document.addEventListener('focusout',event=>{
        if(event.target===input) witness.focus.push({kind:'out',disabled:input.disabled,related:event.relatedTarget?.tagName})
      },true)
      document.addEventListener('focusin',event=>{
        if(event.target===input) witness.focus.push({kind:'in',disabled:input.disabled})
      },true)
      witness.event={trusted:event.isTrusted,repeat:event.repeat}
      for(const ms of [0,25,100,500]) setTimeout(()=>{witness.after.push({ms,...describe(),prevented:event.defaultPrevented})},ms)
    }
    document.addEventListener('keydown',record,true)
  },expectedKey)
}
const exclusive = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', {flag:'wx', mode:0o600, flush:true})

test('combined iPad guide runs on the signed renderer and exact first-party fixture', {timeout:70000}, async t => {
  const run = mkdtempSync(join(root, 'run-')), runIdentity = lstatSync(run)
  const profile = join(run,'profile'), workerTmp = join(run,'worker-tmp'), extension = join(run,'extension')
  const tmp = join(run,'browser-tmp'), installRoot = join(run,'install')
  for (const path of [profile, workerTmp, extension, tmp]) mkdirSync(path, {mode:0o700})
  for (const [name, bytes] of preparedFiles) writeFileSync(join(extension,name), bytes, {mode:0o600, flag:'wx'})
  const children = observeSpawnedChildren(t)
  const boot = {spawned:false, stdoutBytes:0, stderr:'', exit:null, startupMs:null}
  const spawn = childProcess.spawn
  const observedSpawn = t.mock.method(childProcess,'spawn',function (file,args,options) {
    const child = Reflect.apply(spawn,this,[file,args,options])
    if (file === workerNode) {
      child.once('spawn',()=>{boot.spawned=true})
      child.stdout?.on('data',data=>{boot.stdoutBytes+=data.length})
      child.stderr?.on('data',data=>{boot.stderr=(boot.stderr+data.toString()).slice(-2048)})
      child.once('close',(code,signal)=>{boot.exit={code,signal}})
    }
    return child
  })
  syncBuiltinESMExports()
  const messages = [], errors = [], browserErrors = [], denied = [], events = [], recorded = [], checkpoints = []
  const owner = {webContentsId:214}
  const priorTmp = process.env.TMPDIR
  let context, manager, worker, page, confirmation, workerRetired = false, browserClosed = false
  let sent = 0, publication = Promise.resolve()
  function publish() {
    const update = publication.then(async () => {
      assert.deepEqual(errors,[])
      const packet=messages.slice(sent)
      sent += packet.length
      assert.equal(packet.some(message=>message.type==='native'),false)
      if (packet.length) await page.evaluate(entries=>window.fixtureReads.publish(entries),packet)
    })
    publication = update.catch(()=>{})
    return update
  }
  let confirmationAnswer, dates, pickers, alertFocus, progress, actionsClosedAfterCancel, cancelTabCount, tagRemoval, inlineDate
  const mark = name => { checkpoints.push(name); t.diagnostic(name) }
  try {
    process.env.TMPDIR = workerTmp
    const install = new UserRaycastInstall(installRoot)
    const chosen = install.prepare(extension, 'session')
    install.approve(chosen.digest)
    install.enable()
    manager = new UserRaycastManager({
      install, runtime:join(resources,'app.asar.unpacked/dist/user-raycast'), artifact:join(resources,'app.asar.unpacked/dist/trusted-raycast/artifact.tar'),
      nodePath:workerNode, appearanceForSession:()=> 'dark',
      onMessage:(_claimed, message)=>messages.push(message), onError:(_claimed, error)=>errors.push(error.message),
      presentAlert:async (claimed, request, isCurrent, signal) => {
        assert.equal(claimed, owner)
        assert.ok(context && page && isCurrent() && !signal.aborted && confirmation === undefined)
        const {origin:_origin, resolveArtwork:_artwork, ...options} = request
        assert.deepEqual([options.title,options.rememberUserChoice,options.icon], ['Session Confirmation',true,undefined])
        const result = Promise.withResolvers(), closed = Promise.withResolvers()
        const popup = await context.newPage()
        confirmation = {popup,result}
        const close = async () => { if (!popup.isClosed()) await popup.close(); closed.resolve() }
        const documentURL = 'data:text/html;charset=utf-8,' + encodeURIComponent(userRaycastAlertDocument(options, theme))
        await popup.goto(documentURL)
        const cdp = await context.newCDPSession(popup)
        const evaluated = await cdp.send('Runtime.evaluate', {
          expression:'(() => { const bindUserRaycastAlertArtwork = () => () => {}; (' + bindUserRaycastAlert.toString() +
            ')(document, answer => window.fixtureConfirmationAnswer(answer)); return true })()',
          returnByValue:true,
        })
        assert.equal(evaluated.exceptionDetails, undefined, 'Could not bind confirmation keyboard controls')
        assert.equal(evaluated.result.value, true)
        return { result:result.promise, closed:closed.promise, close }
      },
    })
    const startingAt = performance.now()
    const started = manager.start(owner)
    worker = children.capture(manager.childPid)
    try { await started } finally { boot.startupMs=performance.now()-startingAt }
    worker.assertRunning()
    mark('Packaged worker ready')

    process.env.TMPDIR = tmp
    context = await chromium.launchPersistentContext(profile,{executablePath:browserExecutable,headless:true,
      viewport:{width:1512,height:949},deviceScaleFactor:2,locale:'en-US',timezoneId:Intl.DateTimeFormat().resolvedOptions().timeZone,
      reducedMotion:'reduce',serviceWorkers:'block',timeout:11000,
      args:['--use-mock-keychain','--disable-background-networking','--disable-component-update','--disable-sync','--disable-extensions','--host-resolver-rules=MAP * ~NOTFOUND'],
      env:{...process.env,TMPDIR:tmp,TMP:tmp,TEMP:tmp},
    })
    await context.route('**/*',async route => {
      const url = new URL(route.request().url())
      const file = url.origin === origin && route.request().method() === 'GET' && !url.search && files.get(url.pathname)
      if (file) return route.fulfill({status:200,...file})
      denied.push([url.protocol,url.pathname])
      await route.abort()
    })
    ;[page] = context.pages()
    page.on('pageerror',error=>browserErrors.push(error.message))
    await context.exposeBinding('fixtureConfirmationAnswer', ({page:popup}, answer) => {
      assert.equal(popup, confirmation?.popup)
      assert.deepEqual(answer, answerExpected)
      confirmationAnswer = answer
      confirmation.result.resolve(answer)
    })
    await page.exposeBinding('fixtureGuideEvent', async (_frame,event)=>{
      events.push(event)
      await manager.send(owner,event)
      // Main sends pending render packets on the same connection before the
      // field invocation resolves. Preserve that ordering in the page bridge.
      await publish()
    })
    await page.exposeBinding('fixtureGuideClose', async () => { await manager.close() })
    const settings = parseLauncherSurfaceSettings({fuzziness:0.5,history:[],historyEnabled:false,historyLimit:10,maxSearchResultItems:50,searchEngineId:'fuzzysort',searchResultLayout:'compact'})
    await page.addInitScript(({settings, theme})=>{
      const listeners = new Set()
      window.fixtureReads = { publish:packets=>{for (const packet of packets) for (const listener of [...listeners]) listener(packet)} }
      window.tockteamLauncher = {
        onTheme(){},onLocale(){},onTrustedRaycastView(){},onUserRaycastPreferencesView(){return ()=>{}},
        onUserRaycastView(listener){listeners.add(listener);return ()=>listeners.delete(listener)},
        getTheme:async()=>theme,getSurfaceSettings:async()=>settings,recordSearch:async()=>settings,
        search:async()=>({before:[],after:[],sections:[],resultSetId:'launcher-results:1',status:{indexedItemCount:0,rescanStatus:'idle'}}),
        userRaycastClose:()=>window.fixtureGuideClose(), dismiss:async()=>{},
        userRaycastEvent:event=>window.fixtureGuideEvent(event),
      }
    },{settings,theme})
    await page.goto(origin+'/launcher.html')
    await page.waitForFunction(()=>document.documentElement.dataset.launcherReady==='true',undefined,{timeout:6000})
    assert.deepEqual(await page.evaluate(()=>[typeof window.require,typeof window.process]),['undefined','undefined'])
    const ready = messages.find(m=>m.type==='ready')
    assert.ok(ready)
    await page.evaluate(packet=>window.fixtureReads.publish([packet]),{type:'launching',extensionId:ready.extensionId,sessionId:ready.sessionId,
      revision:ready.revision,mode:'view',launch:{digest:chosen.digest,command:'session',title:'Keyboard and VoiceOver Check',arguments:[]}})
    await publish()
    const form = page.getByRole('form',{name:'Extension Form',exact:true})
    await form.waitFor({timeout:4000})
    const formCalendar = form.getByRole('button',{name:'Show Calendar for Form Date',exact:true})
    const formDate = form.getByRole('combobox',{name:'Form Date Date Expression',exact:true})
    const searchInput = page.locator('[data-slot="action-panel"] input[aria-label="Search Actions"]')
    const picker = page.getByRole('group',{name:'Pick a Date',exact:true})
    const actionDate = picker.getByRole('combobox',{name:'Date and Time Date Expression',exact:true})
    const actionCalendar = picker.getByRole('button',{name:'Show Calendar for Date and Time',exact:true})
    const cancel = picker.getByRole('button',{name:'Cancel',exact:true})
    const cdp = await context.newCDPSession(page)
    const seen = step=>recorded.push(step)
    const observedStep = step=>poll(async()=>{await publish();return recorded.includes(step)},step)
    dates = await attachDateFocusObserver(cdp,seen)
    pickers = await attachPickerKeyboardObserver(cdp,seen)
    alertFocus = observeOwnedConfirmationFocus(page,seen)
    await formCalendar.focus()
    await page.keyboard.press('Enter')
    await observedStep('formCalendarOpenedWithReturn')
    await page.keyboard.press('Escape')
    await observedStep('formCalendarEscapeRestoredFocus')
    assert.ok(await focusIs(formDate))
    mark('Step 1 Form Calendar Return and Escape')

    await formCalendar.click()
    const numericFormDate = form.locator('input[type="datetime-local"][aria-label="Form Date"]')
    await numericFormDate.click({position:{x:12,y:10}})
    assert.ok(await focusIs(numericFormDate))
    await page.keyboard.down('Escape')
    await observedStep('formNumericEscapeRestoredFocus')
    await page.keyboard.down('Escape')
    await observedStep(dateFocusRepeatStep)
    await page.keyboard.up('Escape')
    assert.ok(await focusIs(formDate))
    mark('Step 2 Form numeric date Escape and held key')

    await page.keyboard.press('Meta+k')
    await observedStep('actionSearchFocusedWithShortcut')
    assert.ok(await focusIs(searchInput))
    await page.keyboard.type('Pick Action Date',{delay:18})
    await page.keyboard.press('Enter')
    await observedStep('actionDateOpenedFromSearch')
    await actionCalendar.click()
    const numericActionDate = picker.locator('input[type="datetime-local"][aria-label="Date and Time"]')
    await numericActionDate.click({position:{x:12,y:10}})
    assert.ok(await focusIs(numericActionDate))
    await page.keyboard.press('Escape')
    await observedStep('actionNumericEscapeRestoredFocus')
    assert.ok(await focusIs(actionDate))
    cancelTabCount = await tabTo(page,cancel)
    await page.keyboard.press('Enter')
    await observedStep('actionDateCancelRestoredFocus')
    const restoredAction = page.locator('[data-slot="action-panel"]').getByRole('option',{name:'Pick Action Date',exact:true})
    assert.ok(await focusIs(restoredAction))
    await page.keyboard.press('Escape')
    assert.ok(await searchInput.isVisible())
    assert.equal(await searchInput.inputValue(),'')
    await page.keyboard.press('Escape')
    await searchInput.waitFor({state:'hidden',timeout:4500})
    actionsClosedAfterCancel = true
    mark('Step 3 Actions search and date Cancel')

    const confirmButton = form.getByRole('button',{name:'Open Session Confirmation',exact:true})
    await confirmButton.click()
    await observedStep('confirmationInitialFocus')
    const {popup} = confirmation
    const checkbox = popup.getByRole('checkbox',{name:'Do Not Show This Message Again',exact:true})
    await tabTo(popup,checkbox)
    await popup.keyboard.press('Space')
    await observedStep('confirmationCheckboxCheckedWithSpace')
    await tabTo(popup,popup.getByRole('button',{name:'Dismiss Choice',exact:true}))
    await popup.keyboard.press('Enter')
    await poll(async()=>{await publish();return recorded.includes('confirmationLauncherFocusRestored')},'confirmationLauncherFocusRestored')
    assert.deepEqual(confirmationAnswer,answerExpected)
    mark('Step 4 confirmation checkbox, dismissal and launcher focus')

    const color = form.getByRole('combobox',{name:'Color',exact:true})
    await tabTo(page,color)
    await page.keyboard.press('Enter')
    await observedStep('colorOpenedWithReturn')
    await page.keyboard.type('red',{delay:65})
    await form.getByRole('option',{name:'Red',exact:true}).waitFor({timeout:2500})
    await delay(300)
    await publish()
    await watchPickerState(color,'Enter')
    await page.keyboard.press('Enter')
    await observedStep('colorRedChosenWithReturn')
    await poll(async()=>{await publish();return await color.inputValue()==='Red'},'Red selected')
    const tags = form.getByRole('combobox',{name:'Tags',exact:true})
    await tabTo(page,tags)
    await page.keyboard.type('green',{delay:50})
    await form.getByRole('option',{name:'Green',exact:true}).waitFor({timeout:2500})
    await page.keyboard.press('Enter')
    await observedStep('tagsGreenAddedWithReturn')
    await poll(async()=>{await publish();return await form.getByRole('button',{name:'Remove Green',exact:true}).count()===1},'Green tag added')
    await poll(async()=>{await publish();return !(await tags.isDisabled())},'Tags ready after callback')
    assert.ok(await focusIs(tags))
    await watchPickerState(tags,'Backspace')
    await page.keyboard.press('Backspace')
    try {
      await poll(async()=>{await publish();return recorded.includes('tagsGreenRemovedWithBackspace')},'tagsGreenRemovedWithBackspace')
    } finally {
      tagRemoval = await page.evaluate(()=>window.guidePickerDiagnostics?.Tags)
      tagRemoval.eventValues = events.filter(event=>event.kind==='fieldChanged'&&Array.isArray(event.value)).map(event=>event.value)
      tagRemoval.finalGreenChip = await form.getByRole('button',{name:'Remove Green',exact:true}).count()
    }
    await publish()
    await page.keyboard.press('Escape')
    mark('Step 5 Color and Tags keyboard callbacks')

    const inline = form.getByRole('button',{name:'Pick Action Date',exact:true})
    await inline.click()
    await actionCalendar.click()
    assert.ok(await focusIs(actionDate))
    inlineDate = { before:await actionDate.evaluate(input=>{
      const cell = document.getElementById(input.getAttribute('aria-activedescendant'))
      return {hasPopup:input.getAttribute('aria-haspopup'),highlight:cell?.textContent,
        disabled:cell?.getAttribute('aria-disabled'),display:input.value}
    }) }
    await page.keyboard.press('Enter')
    const dateText = form.getByText('Form 0 (Not Recorded) · Action 1 (Date and Time)',{exact:true})
    try {
      await poll(async()=>{await publish();return await dateText.count()===1 && await focusIs(inline)},'one timed callback and inline focus')
    } finally {
      inlineDate.after = await page.evaluate(()=>({
        active:document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim().slice(0,80),
        pickerShown:!!document.querySelector('[data-date-action-picker]'),
        alerts:[...document.querySelectorAll('[role="alert"]:not([hidden])')].map(node=>node.textContent),
        dates:[...document.querySelectorAll('form p')].filter(node=>node.textContent?.startsWith('Form 0 (')).map(node=>node.textContent),
      }))
    }
    mark('Step 6 calendar Return, one timed callback and inline focus')

    const support = join(installRoot,'state','keyboard-voiceover-check.support','keyboard-voiceover-sessions')
    const progressFiles = readdirSync(support)
    assert.equal(progressFiles.length,1)
    progress=JSON.parse(readFileSync(join(support,progressFiles[0])))
    const {counts,flags}=progress
    assert.deepEqual([counts.formDateChanges,counts.formDateSubmissions,counts.actionDateChanges,counts.dropdownChanges,counts.tagChanges,
      counts.confirmationRequests,counts.confirmationResponses,counts.confirmationConfirmed,counts.confirmationDismissed],[0,0,1,1,2,1,1,0,1])
    assert.ok(counts.dropdownSearches>0 && flags.actionDateKindKnown && !flags.actionDateFullDay &&
      flags.dropdownSelectionKnown && !flags.dropdownGreenSelected && flags.tagSelectionKnown && flags.tagHasRed && !flags.tagHasBlue)
    const choices = install.confirmationChoices(chosen.extensionId,'session',chosen.digest)
    assert.equal(choices.get({title:'Session Confirmation',message:'Choose an option to record a private result.',
      primaryAction:{title:'Confirm Choice',style:'default'},dismissAction:{title:'Dismiss Choice',style:'cancel'},rememberUserChoice:true}),false)
    await page.keyboard.press('Escape')
    await poll(async()=>{await publish();return recorded.includes('inlineActionDateEscapeReturnedToSearch')},'Escape returned to search')
    mark('Step 7 Escape to launcher search')
    assert.deepEqual(Object.entries(dates.checks).filter(([,value])=>!value),[])
    assert.deepEqual(Object.entries(pickers.checks).filter(([,value])=>!value),[])
    assert.deepEqual(browserErrors,[])
    assert.deepEqual(denied,[])
    assert.deepEqual(errors,[])
  } finally {
    const cleanupErrors = []
    const pickerDiagnostics = page && !page.isClosed() ? await page.evaluate(()=>window.guidePickerDiagnostics).catch(()=>null) : null
    try {
      if (manager) await manager.close()
      if (worker) worker.assertRetired()
      assert.deepEqual(readdirSync(workerTmp),[])
      workerRetired = true
    } catch (error) { cleanupErrors.push(error) }
    try {
      if (context) await context.close()
      browserClosed = true
    } catch (error) { cleanupErrors.push(error) }
    observedSpawn.mock.restore()
    syncBuiltinESMExports()
    if (priorTmp === undefined) delete process.env.TMPDIR
    else process.env.TMPDIR = priorTmp
    if (workerRetired && browserClosed) {
      const named = lstatSync(run)
      assert.equal(realpathSync(run),run)
      assert.deepEqual([named.dev,named.ino,named.uid],[runIdentity.dev,runIdentity.ino,runIdentity.uid])
      rmSync(run,{recursive:true,force:false})
    }
    exclusive(join(root, 'latest-observations.json'), {checkpoints,recorded,focus:{dates,pickers,confirmation:alertFocus},
      events:events.map(event=>({kind:event.kind,value:event.value,revision:event.revision})), errors,browserErrors,denied,workerRetired,browserClosed,runRemoved:!existsSync(run),
      boot,tagRemoval,pickerDiagnostics,inlineDate,cleanupErrors:cleanupErrors.map(error=>error.message)})
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors,'The private rehearsal did not clean up')
  }
  assert.deepEqual(verifySource(),sourceBinding)
  assert.equal(existsSync(preparedMarker),false)
  assert.equal(runtime().guiLive,false)
  from(target.stage)
  from(target.guide)
  from(rehearsalGuide)
  from(pickerWitness)
  exclusive(join(root, 'guide-rehearsal.json'), {product, signedPackage:target.package, originalGuide:target.guide, guide:rehearsalGuide,
    originalPicker:target.pickerObserver, pickerWitness, source:sourceBinding, bundle:bindings,
    workerNodeSha256:nodeSha, fixture:[...preparedFiles].map(([name,body])=>({name,sha256:sha(body)})),checkpoints,recorded,
    progress:{counts:progress.counts,flags:progress.flags},confirmationAnswer,actionsClosedAfterCancel,cancelTabCount,
    workerRetired,browserClosed,runRemoved:!existsSync(run),stagedAppClaimed:false,stagedAppLaunched:false,
    simulatedDesktopBridge:true,physicalKeysObserved:false,nativeCalendarObserved:false,spokenVoiceOverObserved:false})
})
