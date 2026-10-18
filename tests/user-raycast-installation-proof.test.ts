import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'
import { build, stop } from 'esbuild'
// @ts-expect-error First-party non-launching proof generator.
import { commandOwnerMain } from '../scripts/user-raycast-command-owner-proof.mjs'

test('the independent-installation proof uses actual production catalog, selection and preference IPC bindings', () => {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true), required: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && ['UserRaycastInstallCatalog', 'UserRaycastInstallSelection'].includes(node.expression.getText(source))) required.push(node.getText(source))
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') for (const property of (node.arguments[0] as ts.ObjectLiteralExpression).properties) if (ts.isPropertyAssignment(property) && ['select', 'preferencesGet', 'preferencesUpdate', 'preferencesPick'].includes(property.name.getText(source))) required.push(property.initializer.getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(required.length, 6)
  const main = commandOwnerMain('/private/owned-proof', { installationSelection: true, scene: '/private/owned-proof/scene', files: [], nodePath: '/private/owned-proof/node', deadline: Date.now() + 60000 })
  for (const binding of required) assert.ok(main.includes(binding), 'The proof substitutes an implementation for a selected production installation binding')
  assert.ok(main.includes('user-raycast-install')); assert.ok(main.includes('consentPending')); assert.ok(main.includes('proof.holdClose'))
  assert.ok(main.includes('--use-mock-keychain')); assert.ok(!main.includes('execFile(') && !main.includes('spawn('))
})

test('the selected production preference proof compiles privately without starting Electron', async () => {
  try {
    const main = commandOwnerMain('/private/owned-proof', { installationSelection: true, scene: '/private/owned-proof/scene', files: [], nodePath: '/private/owned-proof/node', deadline: Date.now() + 60000 })
    const compiled = await build({ stdin: { contents: main, resolveDir: new URL('..', import.meta.url).pathname, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true, logLevel: 'silent' })
    assert.ok(compiled.metafile!.inputs['src/user-raycast-preference-contract.ts'])
    assert.ok(compiled.metafile!.inputs['src/user-raycast-preference-store.ts'])
    assert.ok(compiled.outputFiles![0]!.contents.length > 0)
  } finally { stop() }
})
