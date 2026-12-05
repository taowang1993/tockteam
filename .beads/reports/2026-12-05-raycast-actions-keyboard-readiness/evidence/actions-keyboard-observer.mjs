
import assert from 'node:assert/strict'
import { existsSync, lstatSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

// This function runs only in the private Launcher renderer. It observes the
// action search field and retains only fixed fixture values and event counts.
function observeActionSearchField() {
  const listeners = new AbortController()
  let session = null
  let sequence = 0
  const enters = { current: 0, parent: 0 }

  function field() {
    const panel = document.querySelector('[data-slot="action-panel"]')
    if (!panel || panel.hidden) return {}
    const search = panel.querySelector('input[role="combobox"]')
    if (!search || search.hidden) return { panel }
    const title = search.getAttribute('aria-label')
    const scope = title === 'Search Actions' ? 'root' : title === 'Search Continue Later' ? 'submenu' : null
    return { panel, search, scope }
  }
  function observe(event) {
    if (!event.isTrusted) return
    const { panel, search, scope } = field()
    if (!scope || event.target !== search) return
    if (event.type === 'compositionstart') {
      if (document.activeElement !== search) return
      const seed = scope === 'root' ? 'Open' : ''
      session = { search, scope, sequence: ++sequence, seeded: search.value === seed }
      return
    }
    if (event.type === 'compositionend' || event.type === 'focusout') {
      if (session?.search === search) session = null
      return
    }
    if (event.key !== 'Enter' || event.repeat || event.isComposing || event.keyCode === 229
        || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
        || scope !== 'root' || document.activeElement !== search) return
    const selected = panel.querySelector('[role="option"][aria-selected="true"]')?.textContent.trim()
    if (search.value === '日本' && selected === '日本語を開く') enters.current = Math.min(enters.current + 1, 2)
    if (search.value === 'Continue' && selected === 'Continue Task') enters.parent = Math.min(enters.parent + 1, 2)
  }
  for (const type of ['compositionstart','compositionend','focusout','keydown'])
    document.addEventListener(type, observe, { capture: true, signal: listeners.signal })

  function read() {
    const { panel, search, scope } = field()
    const focused = search !== undefined && document.activeElement === search
    const marked = focused && session?.search === search && session.scope === scope
      && session.seeded && search.value === 'にほん'
      ? { sequence: session.sequence, selectionStart: search.selectionStart, selectionEnd: search.selectionEnd }
      : null
    const region = document.querySelector('section[aria-label="Extension Detail"] [data-slot="detail-text"]')
    const counter = [...(region?.querySelectorAll('p') ?? [])]
      .map(node => /^Results ([0-9]+ [0-9]+ [0-9]+ [0-9]+ [0-9]+)$/u.exec(node.textContent.trim())?.[1])
      .find(value => value !== undefined)
    const options = [...(panel?.querySelectorAll('[role="option"]') ?? [])]
    const hasOption = title => options.some(option => option.textContent.trim() === title)
    return {
      scope: scope ?? null, focused, marked, counter: counter ?? null,
      rows: { refreshed: hasOption('Open Home'), parent: hasOption('Continue Task') },
      parentQuery: scope === 'root' && search.value === 'Continue',
      enters: { ...enters },
    }
  }
  return { read, close: () => listeners.abort() }
}

function checkGates(gates) {
  const directory = dirname(gates.refresh)
  assert.equal(dirname(gates.remove), directory)
  assert.deepEqual([basename(gates.refresh),basename(gates.remove)],['refresh-actions','remove-submenu'])
  const stat = lstatSync(directory)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid()
    && (stat.mode & 0o077) === 0 && realpathSync(directory) === directory, 'The Actions fixture directory must be private')
  for (const gate of Object.values(gates)) assert.equal(existsSync(gate), false, 'The Actions fixture has already been used')
}

/** Observe operator input after the caller admits the exact owned command. */
export async function observeActionsKeyboard({ page, gates, identity, activeChildren, phase, signal, waitMs = 10 * 60_000 }) {
  signal?.throwIfAborted()
  assert.ok(Number.isSafeInteger(waitMs) && waitMs > 0 && waitMs <= 30 * 60_000)
  const owners = activeChildren()
  assert.ok(Array.isArray(owners) && owners.length === 1, 'Expected one owned command')
  const readState = async () => {
    const current = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([current.selectedId,current.digest,current.enabled],[identity.installationId,identity.digest,true])
    assert.deepEqual(activeChildren(),owners,'The owned Actions command changed')
  }
  await readState()
  checkGates(gates)
  const probe = await page.evaluateHandle(observeActionSearchField)
  const deadline = performance.now() + waitMs
  async function waitFor(label, predicate) {
    signal?.throwIfAborted()
    while (performance.now() < deadline) {
      const sample = await probe.evaluate(observer => observer.read())
      signal?.throwIfAborted()
      const counts = sample.counter?.split(' ').map(Number)
      assert.ok(!counts || (counts[2] === 0 && counts[3] <= 1 && counts[4] <= 1),
        'The fixture observed an obsolete or duplicate Actions callback')
      if (predicate(sample)) {
        await readState()
        signal?.throwIfAborted()
        return sample
      }
      await delay(24, undefined, { signal })
    }
    throw Error('Timed out waiting for '+label)
  }
  const release = path => writeFileSync(path, 'release\n', { flag: 'wx', mode: 0o600, flush: true })

  try {
    await waitFor('the initial Actions fixture', state => state.counter === '0 0 0 0 0')
    phase('actions-keyboard-ready')
    const root = await waitFor('marked text in Search Actions',
      state => state.counter === '0 0 0 0 0' && state.scope === 'root' && state.marked !== null)
    release(gates.refresh)
    const refreshed = await waitFor('the worker to refresh Actions',
      state => state.counter === '1 0 0 0 0' && state.rows.refreshed)
    assert.deepEqual(refreshed.marked,root.marked,'The refresh changed marked text, selection or focus')
    phase('actions-keyboard-refresh-observed')
    await waitFor('the current action callback', state => state.counter === '1 0 0 1 0' && state.enters.current === 1)
    phase('actions-keyboard-current-invoked')
    await waitFor('marked text in Continue Later',
      state => state.counter === '1 0 0 1 0' && state.scope === 'submenu' && state.marked !== null)
    release(gates.remove)
    await waitFor('the parent query and focus after submenu removal',
      state => state.counter === '1 1 0 1 0' && state.parentQuery && state.focused && state.rows.parent)
    phase('actions-keyboard-parent-restored')
    const final = await waitFor('the parent action callback', state => state.counter === '1 1 0 1 1' && state.enters.parent === 1)
    assert.deepEqual(final.enters,{current:1,parent:1})
    phase('actions-keyboard-complete')
    return { draftAndSelectionPreserved: true, parentQueryRestored: true,
      callbacks: {previous:0,current:1,parent:1}, trustedEnterEvents:final.enters }
  } finally {
    try { await probe.evaluate(observer => observer.close()) }
    finally { await probe.dispose() }
  }
}
