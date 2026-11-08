export const reviewedNotionKey = 'notion/search-page'
export const reviewedNotionPackage = {
  proofSha256: "042eb7e70293c6830590dfc68ecd83f39c055c67e01824e1db5dab317fb938f4",
  bundleSha256: "0d696595f1b60a7967c1214e12945889e56a415cba154929c5095848dbd827d1",
  asarSha256: "74828c83f9389ceeead9d68f9cea55693739d0a7f66a1515d9d61077e815b328",
  mainSha256: "6036bd7129d8ff85e0cf3d2c3b60cb73a638c3b69f55b88580f9733c19e72704",
  notion: { beforeLine: 25185, startLine: 33583 },
}
export const reviewedNotionCatalogs = [
  { label: 'matching', applications: [{ name: 'Notion', path: '/Applications/Fixture Notion.app', bundleId: 'test.fixture.notion' }] },
  { label: 'missing', applications: [] },
]

// Serialized into the authenticated disposable Main before its entry point.
export function armReviewedNotionCatalog(config, app) {
  const assert = process.getBuiltinModule('node:assert/strict')
  assert.ok(app.isPackaged && process.argv.includes(config.proofFlag)
    && process.env.TOCKTEAM_PACKAGED_SMOKE === '1' && process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF === '1'
    && process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF === '1' && typeof process.send === 'function'
    && process.connected === true && /^[0-9a-f]{64}$/u.test(process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? ''),
  'The Notion catalog requires authenticated packaged proof mode with denied effects')
  const fs = process.getBuiltinModule('node:fs')
  const { join } = process.getBuiltinModule('node:path')
  const { createHash } = process.getBuiltinModule('node:crypto')
  const { Session } = process.getBuiltinModule('node:inspector')
  const journal = join(config.fixture, 'notion-default.jsonl')
  fs.writeFileSync(journal, '', { flag: 'wx', mode: 0o600 })
  const note = entry => fs.appendFileSync(journal, JSON.stringify(entry) + '\n')
  const inspector = new Session()
  inspector.connect()
  const call = (method, params = {}) => {
    let complete = false, error, value
    inspector.post(method, params, (failure, result) => { complete = true; error = failure; value = result })
    assert.ok(complete, 'Owned Main debugger did not answer ' + method)
    if (error) throw error
    return value
  }
  call('Debugger.enable')
  const { breakpointId } = call('Debugger.setBreakpointByUrl', {
    url: config.parentURL, lineNumber: config.beforeLine, columnNumber: 0,
  })
  const evaluate = (frame, expression) => {
    const result = call('Debugger.evaluateOnCallFrame', { callFrameId: frame.callFrameId, expression, returnByValue: true })
    if (result.exceptionDetails) throw Error('Owned Notion default could not be verified. '
      + (result.exceptionDetails.exception?.description ?? result.exceptionDetails.text).split('\n')[0].slice(0, 256))
    return result.result.value
  }
  const name = 'tockteam.reviewed.notion-default.' + process.pid
  const key = Symbol.for(name)
  let boundScript, ownerId, pending, completed = 0
  assert.equal(globalThis[key], undefined)
  Object.defineProperty(globalThis, key, { configurable: true, value() {
    assert.ok(pending && !pending.queried, 'The owned Notion catalog was already read')
    pending.queried = true
    const { label, applications } = pending.catalog
    note({ type: 'catalog', case: label, ownerId, defaultValue: 'Notion', rows: applications.length })
    return applications
  } })
  inspector.on('Debugger.paused', ({ params }) => {
    const hits = params.hitBreakpoints ?? []
    if (!hits.includes(breakpointId)) return
    try {
      assert.deepEqual(hits, [breakpointId])
      assert.ok(!pending && completed < config.catalogs.length, 'Unexpected Notion default resolution')
      const [frame, caller] = params.callFrames
      const { scriptId, lineNumber, columnNumber } = frame.location
      assert.equal(frame.functionName, 'resolveUserRaycastPreferenceApplications')
      assert.equal(lineNumber, config.beforeLine)
      assert.equal(caller.functionName, 'start')
      assert.equal(caller.location.scriptId, scriptId)
      assert.equal(caller.location.lineNumber, config.startLine)
      if (boundScript === undefined) {
        const { scriptSource } = call('Debugger.getScriptSource', { scriptId })
        const sha256 = createHash('sha256').update(scriptSource).digest('hex')
        assert.equal(sha256, config.mainSha256)
        const lines = scriptSource.split('\n', config.startLine + 1)
        assert.equal(lines[lineNumber].trim(), 'const lookup2 = options.applications;')
        assert.ok(columnNumber <= lines[lineNumber].indexOf('options.applications'))
        assert.ok(lines[config.startLine].includes('await resolveUserRaycastPreferenceApplications('))
        boundScript = scriptId
        note({ type: 'main-script', sha256, lineNumber })
      }
      assert.equal(scriptId, boundScript)
      const observedOwner = evaluate(caller, `(() => {
        if (this.preparing !== preparing || preparing.owner !== owner || chosen.extensionId !== 'notion' || chosen.command !== 'search-page'
          || chosen.digest !== ${JSON.stringify(config.digest)} || launch.launchType !== 'userInitiated') {
          throw Error('Unexpected Notion command or owner')
        }
        return owner.webContentsId
      })()`)
      assert.ok(Number.isSafeInteger(observedOwner) && observedOwner > 0)
      ownerId ??= observedOwner
      assert.equal(observedOwner, ownerId)
      pending = { catalog: config.catalogs[completed], queried: false }
      assert.equal(evaluate(frame, `(() => {
        const current = options.isCurrent, signal = options.signal
        if (definition2.kind !== 'appPicker' || definition2.name !== 'open_in' || definition2.required !== false
          || definition2.defaultValue !== 'Notion' || value !== 'Notion' || values.open_in !== value
          || typeof options.applications !== 'function' || !current() || signal.aborted) {
          throw Error('The original optional Notion default is not current')
        }
        options.applications = (live, cancel) => {
          if (live !== current || cancel !== signal || !live() || cancel.aborted) throw Error('Stale Notion lookup')
          return globalThis[Symbol.for(${JSON.stringify(name)})]()
        }
        return true
      })()`), true)
      call('Debugger.resume')
    } catch (error) {
      try { note({ type: 'fault', message: String(error) }) } finally { process.reallyExit(74) }
    }
  })
  app.once('will-quit', () => {
    inspector.disconnect()
    delete globalThis[key]
  })
  return env => {
    assert.ok(pending?.queried, 'The signed resolver did not read the owned Notion catalog')
    const { label, applications } = pending.catalog
    const preferences = JSON.parse(env.TRUSTED_RAYCAST_PREFERENCES)
    if (applications.length) assert.deepEqual(preferences.open_in, applications[0])
    else assert.ok(!Object.hasOwn(preferences, 'open_in'), 'An absent optional Notion default must be omitted')
    const sessionId = env.TOCKTEAM_USER_RAYCAST_SESSION
    assert.match(sessionId, /^[0-9a-f-]{36}$/u)
    note({ type: 'preferences', case: label, sessionId, openIn: preferences.open_in })
    pending = undefined
    completed++
  }
}
