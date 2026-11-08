export const reviewedColorKey = 'color-picker/menu-bar'
export const reviewedFixtureColor = '#3B82F6'

// These functions are serialized into the authenticated paused Main.
export function createReviewedColorMenu(electron, color, note) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const { EventEmitter } = process.getBuiltinModule('node:events')
  const menus = new WeakMap()
  const buildFromTemplate = electron.Menu.buildFromTemplate
  let admitted = false, created = false, destroyed = false, clicked = false
  let pending, current

  const Tray = new Proxy(electron.Tray, {
    construct(target, args, newTarget) {
      if (!admitted) return Reflect.construct(target, args, newTarget)
      assert.ok(!created, 'The reviewed Color Picker gets exactly one inert tray')
      created = true
      note({ type: 'create' })
      return {
        setToolTip(tooltip) {
          assert.ok(!destroyed)
          assert.equal(tooltip, 'Color Picker')
          note({ type: 'tooltip', tooltip })
        },
        setContextMenu(menu) {
          assert.ok(!destroyed && menus.has(menu), 'The Color Picker tray requires its own inert projection')
          current = menus.get(menu)
          note({ type: 'projection', pickerEnabled: false, favorites: current.click ? [color] : [], recent: [] })
          if (clicked || pending || !current.click) return
          pending = setImmediate(() => {
            pending = undefined
            if (destroyed || !current.click) return
            clicked = true
            note({ type: 'action', color })
            current.click()
          })
        },
        destroy() {
          assert.ok(!destroyed, 'The inert Color Picker tray is already closed')
          destroyed = true
          clearImmediate(pending)
          note({ type: 'close' })
        },
      }
    },
  })
  const Menu = new Proxy(electron.Menu, {
    get(target, key, receiver) {
      if (key !== 'buildFromTemplate') return Reflect.get(target, key, receiver)
      return function buildReviewedTemplate(template) {
        if (!admitted) return Reflect.apply(buildFromTemplate, target, arguments)
        assert.ok(created && !destroyed && Array.isArray(template) && template.length === 3)
        const [picker, favorites, recent] = template
        assert.deepEqual(picker, { label: 'Pick Color (Unsupported)', enabled: false })
        assert.equal(favorites.label, 'Favorites')
        assert.equal(recent.label, 'Recent Colors')
        const empty = [{ label: 'No Saved Colors', enabled: false }]
        assert.deepEqual(recent.submenu, empty)
        assert.equal(favorites.submenu.length, 1)
        const [selected] = favorites.submenu
        const menu = new EventEmitter()
        if (selected.label === color) {
          assert.equal(typeof selected.click, 'function')
          menus.set(menu, { click: selected.click })
        } else {
          assert.deepEqual(favorites.submenu, empty)
          menus.set(menu, {})
        }
        return menu
      }
    },
  })
  const clipboard = new Proxy(electron.clipboard, {
    get(target, key) {
      const member = Reflect.get(target, key, target)
      if (typeof member !== 'function') return member
      return (...args) => {
        assert.ok(!admitted, 'The reviewed Color Picker cannot reach the system clipboard')
        return Reflect.apply(member, target, args)
      }
    },
  })
  return {
    Tray, Menu, clipboard,
    admit() {
      assert.ok(!admitted)
      admitted = true
      note({ type: 'admitted' })
    },
  }
}

export function armReviewedColorMenu(config, makeMenu, electron) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const fs = process.getBuiltinModule('node:fs')
  const { join } = process.getBuiltinModule('node:path')
  const { createHash } = process.getBuiltinModule('node:crypto')
  const { Session } = process.getBuiltinModule('node:inspector')
  const journal = join(config.fixture, 'color-menu.jsonl')
  fs.writeFileSync(journal, '', { flag: 'wx', mode: 0o600 })
  const note = entry => fs.appendFileSync(journal, JSON.stringify(entry) + '\n')
  const menu = makeMenu(electron, config.color, note)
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
  const locations = new Map()
  const remember = (id, location) => {
    const all = locations.get(id) ?? new Map()
    all.set(location.scriptId, location)
    locations.set(id, all)
  }
  inspector.on('Debugger.breakpointResolved', ({ params }) => remember(params.breakpointId, params.location))
  const setBreakpoint = lineNumber => {
    const { breakpointId, locations } = call('Debugger.setBreakpointByUrl', { url: config.parentURL, lineNumber, columnNumber: 0 })
    for (const location of locations) remember(breakpointId, location)
    return breakpointId
  }
  const before = setBreakpoint(config.beforeLine), native = setBreakpoint(config.nativeLine)
  const name = 'tockteam.reviewed.color-menu.' + process.pid
  const key = Symbol.for(name)
  const cleanup = []
  let boundScript, ownedSession, tray
  assert.equal(globalThis[key], undefined)
  const substitute = (object, property, value) => {
    const descriptor = Object.getOwnPropertyDescriptor(object, property)
    Object.defineProperty(object, property, { configurable: true, writable: true, value })
    cleanup.push(() => {
      if (object[property] !== value) return
      if (descriptor) Object.defineProperty(object, property, descriptor)
      else delete object[property]
    })
  }
  Object.defineProperty(globalThis, key, { configurable: true, value: {
    use(message, mode, mainMenu, currentTray, currentSession) {
      assert.ok(ownedSession && message.sessionId === ownedSession && message.extensionId === 'color-picker'
        && mode === 'menu-bar' && (message.type === 'ready' || message.type === 'patch'))
      assert.equal(mainMenu, electron.Menu)
      if (tray) {
        assert.equal(currentTray, tray)
        assert.equal(currentSession, ownedSession)
        return tray
      }
      assert.equal(currentTray, undefined)
      substitute(mainMenu, 'buildFromTemplate', menu.Menu.buildFromTemplate)
      substitute(electron.clipboard, 'readText', menu.clipboard.readText)
      substitute(electron.clipboard, 'writeText', menu.clipboard.writeText)
      note({ type: 'legacy-ports' })
      tray = new menu.Tray()
      tray.setToolTip('Color Picker')
      return tray
    },
  } })
  const install = `(() => {
    const state = globalThis[Symbol.for(${JSON.stringify(name)})]
    const tray = state.use(message3, command2.mode, Menu, userRaycastMenuTray, userRaycastMenuTraySession)
    userRaycastMenuTray = tray
    userRaycastMenuTraySession = message3.sessionId
    return true
  })()`
  inspector.on('Debugger.paused', ({ params }) => {
    const hit = params.hitBreakpoints ?? []
    if (!hit.includes(before) && !hit.includes(native)) return
    try {
      assert.deepEqual(hit, [before], 'The reviewed command reached the real tray constructor')
      const [frame] = params.callFrames
      assert.equal(frame.location.scriptId, boundScript)
      assert.equal(frame.location.lineNumber, config.beforeLine)
      const value = call('Debugger.evaluateOnCallFrame', { callFrameId: frame.callFrameId, expression: install, returnByValue: true })
      if (value.exceptionDetails) throw Error('The owned Color Picker tray could not be substituted. '
        + (value.exceptionDetails.exception?.description ?? value.exceptionDetails.text).split('\n')[0].slice(0, 256))
      assert.equal(value.result?.value, true)
      call('Debugger.resume')
    } catch (error) {
      try { note({ type: 'fault', message: String(error) }) } finally {
        // This is the authenticated disposable Main. Never resume into the real constructor on a proof failure.
        process.reallyExit(74)
      }
    }
  })
  electron.app.once('will-quit', () => {
    inspector.disconnect()
    for (const restore of cleanup.reverse()) restore()
    delete globalThis[key]
  })
  return sessionId => {
    assert.match(sessionId, /^[0-9a-f-]{36}$/u)
    const binding = id => {
      const all = [...(locations.get(id)?.values() ?? [])]
      assert.equal(all.length, 1, 'The signed Main tray breakpoint did not bind uniquely')
      return all[0]
    }
    const preparation = binding(before), constructor = binding(native)
    assert.equal(preparation.scriptId, constructor.scriptId)
    assert.equal(preparation.lineNumber, config.beforeLine)
    assert.equal(constructor.lineNumber, config.nativeLine)
    const { scriptSource } = call('Debugger.getScriptSource', { scriptId: preparation.scriptId })
    assert.equal(createHash('sha256').update(scriptSource).digest('hex'), config.mainSha256)
    const lines = scriptSource.split('\n')
    assert.equal(lines[config.beforeLine].trim(), 'if (!userRaycastMenuTray) {')
    assert.equal(lines[config.nativeLine].trim(), 'userRaycastMenuTray = new Tray(icon);')
    assert.equal(preparation.columnNumber, lines[config.beforeLine].indexOf('if'))
    assert.ok(constructor.columnNumber <= lines[config.nativeLine].indexOf('new Tray'))
    boundScript = preparation.scriptId
    ownedSession = sessionId
    note({ type: 'main-script', sha256: config.mainSha256, before: preparation.lineNumber, native: constructor.lineNumber })
    menu.admit()
  }
}
