import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'
import { buildTailwindCss } from '../scripts/tailwind.mjs'
import { createUserRaycastCommandAliases } from '../src/launcher-user-raycast-command-aliases.ts'
import { createUserRaycastCommandShortcuts } from '../src/launcher-user-raycast-command-shortcuts.ts'
import { createUserRaycastSavedTextActions } from '../src/launcher-user-raycast-saved-text-actions.ts'

const root = fileURLToPath(new URL('../', import.meta.url))

function launcherSources() {
  const source = ts.createSourceFile('build.mjs', readFileSync(join(root, 'scripts/build.mjs'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const declaration = source.statements.filter(ts.isVariableStatement).flatMap(statement => [...statement.declarationList.declarations])
    .find(declaration => ts.isIdentifier(declaration.name) && declaration.name.text === 'launcherTailwindCss')
  assert.ok(declaration?.initializer && ts.isAwaitExpression(declaration.initializer) && ts.isCallExpression(declaration.initializer.expression))
  const call = declaration.initializer.expression
  assert.equal(call.expression.getText(source), 'buildTailwindCss')
  assert.equal(call.arguments[0]?.getText(source), 'root')
  const array = call.arguments[1]
  assert.ok(array && ts.isArrayLiteralExpression(array))
  return array.elements.map(element => {
    assert.ok(ts.isObjectLiteralExpression(element))
    const properties = new Map(element.properties.map(property => {
      assert.ok(ts.isPropertyAssignment(property) && ts.isIdentifier(property.name))
      return [property.name.text, property.initializer] as const
    }))
    assert.deepEqual([...properties.keys()].sort(), ['base', 'negated', 'pattern'])
    assert.equal(properties.get('base')?.getText(source), 'root')
    assert.equal(properties.get('negated')?.kind, ts.SyntaxKind.FalseKeyword)
    const pattern = properties.get('pattern')
    assert.ok(pattern && ts.isStringLiteral(pattern))
    return { base: root, negated: false, pattern: pattern.text }
  })
}

function assertIconStyles(css: string) {
  const grid = css.match(/\.grid-cols-4\{([^}]*)\}/u)?.[1] ?? ''
  assert.match(grid, /grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/u, 'Symbol Choices retains its four-column grid')
  assert.match(css, /\.min-h-20\{[^}]*min-height:/u, 'preview space is reserved before an image loads')
  assert.match(css, /\.size-20\{[^}]*width:[^}]*height:/u, 'icon previews have explicit width and height')
  assert.match(css, /\.min-h-9\{[^}]*min-height:/u, 'symbol choices retain their minimum button height')
  assert.match(css, /\.aria-pressed\\:ring-2\[aria-pressed=true\]\{[^}]*--tw-ring-shadow:/u, 'the selected color has a visible ring')
  assert.match(css, /\.aria-pressed\\:ring-ring\[aria-pressed=true\]\{[^}]*--tw-ring-color:/u, 'the selected ring uses the theme color')
}

test('launcher control editors retain their compiled layout and selected-color styles', async () => {
  const editors = ['src/launcher-user-raycast-extension-appearance.ts', 'src/launcher-user-raycast-command-shortcuts.ts', 'src/launcher-user-raycast-build-storage.ts']
  // The direct scan establishes the expected CSS before checking the real build's source list.
  assertIconStyles(await buildTailwindCss(root, editors.map(pattern => ({ base: root, negated: false, pattern }))))
  const scanned = new Set<string>()
  const css = await buildTailwindCss(root, launcherSources(), event => {
    if (event.kind === 'scanner') for (const file of event.files) scanned.add(file)
  })
  assertIconStyles(css)
  for (const editor of editors) assert.ok(scanned.has(join(root, editor)), `${editor} contributes its actual styles to the launcher`)
})

test('compiled launcher review text and keyboard focus use the readable foreground in both modes', async () => {
  const css = await buildTailwindCss(root, launcherSources())
  // The solid button fill is too dark to double as small text or a thin outline in dark mode.
  const foreground = 'var(--dsw-alias-brand-text,CanvasText)'
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/gu)]
  const declarations = (selector: string) => rules
    .filter(([, selectors]) => selectors!.split(',').some(part => part.trim() === selector))
    .map(match => match[2]).join(';')
  const firstUse = '#launcher-root [data-view=extension-first-use]'
  assert.ok(declarations(firstUse + ' .extension-first-use-eyebrow').includes('color:' + foreground))
  for (const selector of [
    '.launcher-command-control', '.launcher-command-row', '.launcher-command-footer-action',
    '.launcher-command-select-item', firstUse + ' .extension-first-use-primary',
  ]) {
    const styles = declarations(selector + ':focus-visible')
    assert.ok(styles.includes('outline:2px solid ' + foreground), selector)
    assert.doesNotMatch(styles, /outline:none/u)
  }
  // After a click Chromium can move focus on Command–K without matching :focus-visible.
  const activeAction = declarations('.launcher-command-menu-item:focus')
  assert.ok(activeAction.includes('outline:2px solid ' + foreground), 'the focused action stays visible after pointer input')
  assert.ok(activeAction.includes('background:var(--dsw-alias-interactive-bg-hover'))
  assert.doesNotMatch(activeAction, /outline:none/u)
  const setup = declarations('#launcher-root [data-view=preference-setup] .launcher-command-control:focus-visible')
  assert.ok(setup.includes('border-color:var(--dsw-alias-brand-text,'), 'setup uses a contrasting border for keyboard focus')
  assert.ok(css.includes('outline-color:' + foreground), 'inline utility classes also use the foreground')
  assert.ok(!css.includes('outline-color:var(--dsw-alias-brand-primary,CanvasText)'))
})

test('default launcher hints stay readable on selected rows and empty search fields', async () => {
  const css = await buildTailwindCss(root, launcherSources())
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/gu)]
  const color = (selector: string) => {
    const rule = rules.find(([, selectors]) => selectors!.includes(':root:not([data-tockteam-skin]) #launcher-root ')
      && selectors!.includes(selector))
    assert.ok(rule, `Missing default-only hint style for ${selector}`)
    return rule[2]!.match(/color:light-dark\((#[\da-f]{6}),|color:light-dark\(var\([^)]+\),(#[\da-f]{6})\)/u)
  }
  const luminance = (hex: string) => [0.2126, 0.7152, 0.0722].reduce((value, weight, index) => {
    const channel = parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255
    return value + weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  }, 0)
  // The composited light selection behind a keycap is darker than the row.
  for (const selector of ['kbd', '.launcher-result-hint', '[data-slot=list-accessory]']) {
    const light = color(selector)?.[1]
    assert.ok(light && (luminance('#cecddb') + 0.05) / (luminance(light) + 0.05) >= 4.5, selector)
  }
  for (const selector of ['input[role=combobox]', 'input.launcher-command-control']) {
    const dark = color(selector)?.[2]
    assert.ok(dark && (luminance(dark) + 0.05) / (luminance('#1b1b1b') + 0.05) >= 4.5, selector)
  }
})

test('the packaged Launcher stylesheet makes Markdown code blocks scroll horizontally', async () => {
  const scanned = new Set<string>()
  const css = await buildTailwindCss(root, launcherSources(), event => {
    if (event.kind === 'scanner') for (const file of event.files) scanned.add(file)
  })
  assert.ok(/\.overflow-x-auto\{overflow-x:auto\}/u.test(css), 'Long code lines need the compiled horizontal scroll utility')
  assert.ok(scanned.has(join(root, 'src/user-raycast-detail-markdown.ts')), 'The packaged scan must include the Markdown renderer')
})

test('launcher styles hide hidden control panels without overriding visible panels or other surfaces', async () => {
  const css = await buildTailwindCss(root, launcherSources())
  // Keep the actual compiled display rules; JSDOM does not parse the full modern stylesheet.
  const displayRules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/gu)].filter(([, selector, declarations]) =>
    /(?:^|;)display:/u.test(declarations!) && (selector!.split(',').some(part => part.trim() === '.flex') || selector!.includes('[hidden]')),
  ).map(match => match[0]).join('\n')
  assert.match(displayRules, /\.flex\{display:flex\}/u, 'the real author layout rule is present')
  const require = createRequire(join(root, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json'))
  const { JSDOM } = require('jsdom')
  const dom = new JSDOM('<!doctype html><main id="launcher-root" class="flex"></main>')
  const controls: { element: HTMLElement; dispose(): void }[] = []
  try {
    const { document } = dom.window
    const style = document.createElement('style'); style.textContent = displayRules; document.head.append(style)
    assert.ok(style.sheet)
    const rules = Array.from(style.sheet.cssRules) as CSSStyleRule[]
    // Inspect author declarations directly: JSDOM's computed style does not preserve UA/author precedence here.
    const displays = (element: HTMLElement) => rules.filter(rule => element.matches(rule.selectorText))
      .map(rule => [rule.style.getPropertyValue('display'), rule.style.getPropertyPriority('display')])
    const assertHidden = (element: HTMLElement, label: string) => assert.ok(
      displays(element).some(([value, priority]) => value === 'none' && priority === 'important'),
      `${label} has a compiled hidden-state rule that overrides layout utilities`,
    )
    const launcher = document.getElementById('launcher-root')!
    const save = async () => { assert.fail('layout checks must not send a request') }
    const reload = () => { assert.fail('layout checks must not reload state') }
    for (const create of [createUserRaycastCommandAliases, createUserRaycastCommandShortcuts, createUserRaycastSavedTextActions]) {
      const control = create(document, save, reload); controls.push(control); launcher.append(control.element)
      const label = control.element.getAttribute('aria-label')
      assert.equal(control.element.hidden, true, `${label} starts hidden`)
      assertHidden(control.element, label ?? 'Control')
      control.element.hidden = false
      assert.deepEqual(displays(control.element), [['flex', '']], `${label} retains its visible layout`)
      control.element.hidden = true
      assertHidden(control.element, label ?? 'Control')
    }
    launcher.hidden = true
    assertHidden(launcher, 'Launcher Root')
    launcher.hidden = false
    assert.deepEqual(displays(launcher), [['flex', '']], 'the visible root retains its layout')
    launcher.setAttribute('hidden', 'UNTIL-FOUND')
    assert.deepEqual(displays(launcher), [['flex', '']], 'the root preserves hidden-until-found layout behavior')
    launcher.hidden = false
    const untilFound = document.createElement('section'); untilFound.className = 'flex'; untilFound.setAttribute('hidden', 'until-found'); launcher.append(untilFound)
    assert.deepEqual(displays(untilFound), [['flex', '']], 'hidden-until-found descendants retain their layout behavior')
    const outside = document.createElement('section'); outside.className = 'flex'; outside.hidden = true; document.body.append(outside)
    assert.deepEqual(displays(outside), [['flex', '']], 'the launcher rule does not change other surfaces')
  } finally {
    for (const control of controls) control.dispose()
    dom.window.close()
  }
})

test('the packaged stylesheet includes the preferences dialog and its overlay color', async () => {
  const scanned = new Set<string>()
  const css = await buildTailwindCss(root, launcherSources(), event => {
    if (event.kind === 'scanner') for (const file of event.files) scanned.add(file)
  })
  for (const source of ['launcher-user-raycast-preferences', 'launcher-command-inputs', 'launcher-user-raycast-arguments', 'user-raycast-toast-renderer']) {
    assert.ok(scanned.has(join(root, 'src', source + '.ts')), 'include the styles from ' + source)
  }
  assert.match(css, /\.bg-overlay\{background-color:var\(--dsw-alias-bg-overlay\)/u)
  assert.match(css, /\.box-border\{box-sizing:border-box/u)
  assert.ok(css.includes('::backdrop{background-color:#0006}'), 'the launcher palette must compile the 40% scrim')
})
