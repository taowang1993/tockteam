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

test('hidden launcher control panels stay out of layout while visible panels keep their layout', async () => {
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
    const launcher = document.getElementById('launcher-root')!
    const save = async () => { assert.fail('layout checks must not send a request') }
    const reload = () => { assert.fail('layout checks must not reload state') }
    for (const create of [createUserRaycastCommandAliases, createUserRaycastCommandShortcuts, createUserRaycastSavedTextActions]) {
      const control = create(document, save, reload); controls.push(control); launcher.append(control.element)
      const label = control.element.getAttribute('aria-label')
      assert.equal(control.element.hidden, true, `${label} starts hidden`)
      assert.equal(dom.window.getComputedStyle(control.element).display, 'none', `${label} occupies no layout space when hidden`)
      control.element.hidden = false
      assert.equal(dom.window.getComputedStyle(control.element).display, 'flex', `${label} retains its visible layout`)
      control.element.hidden = true
      assert.equal(dom.window.getComputedStyle(control.element).display, 'none', `${label} leaves layout when hidden again`)
    }
    launcher.hidden = true
    assert.equal(dom.window.getComputedStyle(launcher).display, 'none', 'the launcher root also honors its hidden state')
    launcher.hidden = false
    assert.equal(dom.window.getComputedStyle(launcher).display, 'flex', 'the visible root retains its layout')
    const outside = document.createElement('section'); outside.className = 'flex'; outside.hidden = true; document.body.append(outside)
    assert.equal(dom.window.getComputedStyle(outside).display, 'flex', 'the launcher rule does not change other surfaces')
  } finally {
    for (const control of controls) control.dispose()
    dom.window.close()
  }
})
