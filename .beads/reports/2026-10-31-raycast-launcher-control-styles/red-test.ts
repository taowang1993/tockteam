import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'
import { buildTailwindCss } from '../scripts/tailwind.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))

function launcherSources() {
  const source = ts.createSourceFile('build.mjs', readFileSync(join(root, 'scripts/build.mjs'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  assert.equal(source.parseDiagnostics.length, 0)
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
