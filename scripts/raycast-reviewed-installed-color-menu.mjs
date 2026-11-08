export const reviewedColorKey = 'color-picker/menu-bar'
export const reviewedFixtureColor = '#3B82F6'

// These functions are serialized into the authenticated paused Main.
export function createReviewedColorMenu(electron, color, note) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const { EventEmitter } = process.getBuiltinModule('node:events')
  const menus = new WeakMap()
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
        if (!admitted) return Reflect.apply(target.buildFromTemplate, target, arguments)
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

export function armReviewedColorMenu(config, makeMenu) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const fs = process.getBuiltinModule('node:fs')
  const { join } = process.getBuiltinModule('node:path')
  const { createRequire, registerHooks } = process.getBuiltinModule('node:module')
  const electron = createRequire(process.execPath)('electron')
  assert.equal(process.type, 'browser')
  const journal = join(config.fixture, 'color-menu.jsonl')
  fs.writeFileSync(journal, '', { flag: 'wx', mode: 0o600 })
  const note = entry => fs.appendFileSync(journal, JSON.stringify(entry) + '\n')
  const menu = makeMenu(electron, config.color, note)
  const name = 'tockteam.reviewed.color-menu.' + process.pid
  const key = Symbol.for(name)
  let bound = false
  assert.equal(globalThis[key], undefined)
  Object.defineProperty(globalThis, key, { configurable: true, value: {
    electron, menu, bind() {
      assert.ok(!bound)
      bound = true
      note({ type: 'main-import' })
    },
  } })
  // These are the exact named imports of the sealed Main. Other importers retain Electron's own module.
  const source = `
    const state = globalThis[Symbol.for(${JSON.stringify(name)})]
    export const { Tray, Menu, clipboard } = state.menu
    export const { BrowserWindow, Notification, app, dialog, globalShortcut, ipcMain, nativeImage,
      nativeTheme, net, safeStorage, screen, session, shell, systemPreferences } = state.electron
    state.bind()
  `
  const url = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === 'electron' && context.parentURL === config.parentURL) return { url, format: 'module', shortCircuit: true }
      return next(specifier, context)
    },
  })
  return () => {
    assert.ok(bound, 'Signed Main did not bind the inert Color Picker tray')
    hooks.deregister()
    delete globalThis[key]
    menu.admit()
  }
}
