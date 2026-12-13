import { proofCliOptions } from './fixtures/raycast-proof-cli.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
// @ts-expect-error Reusable first-party packaged proof runner.
import { packagedProofScene } from '../scripts/raycast-packaged-desktop-proof.mjs'
// @ts-expect-error First-party offline installed scene.
import { prepareSubmenuFormProof, verifySubmenuFormFixture, submenuFormAccessibility } from '../scripts/raycast-submenu-form-proof-scene.mjs'

test('installed submenu/Form proof selects an exclusive fixed scene', () => {
  assert.equal(packagedProofScene({ submenuFormOnly: true }), 'submenu-form')
  for (const other of ['formEditingOnly', 'extensionActionsOnly', 'nativeOnly', 'reviewedInstalledOnly']) {
    assert.throws(() => packagedProofScene({ submenuFormOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('installed submenu/Form proof refuses missing installation guards before reading a package', () => {
  for (const flags of [[], ['--disposable-installed']]) {
    const result = spawnSync(process.execPath, [
      resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'),
      '--main-display-authorized', '--submenu-form-only', '--package-proof=/absent/result.json', ...flags,
    ], proofCliOptions)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Submenu and Form verification requires --disposable-installed and --single-install/u)
    assert.doesNotMatch(result.stderr, /ENOENT|Require a private package proof/u)
  }
})

test('offline submenu/Form fixture uses normal approval and detects changed source', t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-submenu-form-proof.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data')
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  const prepared = prepareSubmenuFormProof(fixture, userData)
  const install = new UserRaycastInstall(join(userData, 'launcher/user-raycast-install'))
  assert.equal(install.status().enabled, true)
  assert.equal(prepared.identity.digest, '91eeefb27a439f17ac57f6650024d7ae09256f465538818f0781a75ccc0eb744')
  assert.deepEqual(readdirSync(fixture).sort(), ['package.json', 'show.js'])
  const sha = (name: string) => createHash('sha256').update(readFileSync(join(fixture, name))).digest('hex')
  assert.equal(sha('package.json'), '04f9be1f61ca8714f5cbb225fda0b48f95b9ad3955610dde30b6e66de73ddab7')
  assert.equal(sha('show.js'), 'f2f92e1743f7c68846f329f933fd8b46238b4f47f80cc6abd17cde25a50858e4')
  verifySubmenuFormFixture(prepared)
  appendFileSync(join(fixture, 'show.js'), '\n// Changed fixture.\n')
  assert.throws(() => verifySubmenuFormFixture(prepared), /fixture source changed/u)
})

const axNode = (name: string, role: string, value?: string, ignored = false) => ({ ignored, name: { value: name }, role: { value: role }, ...(value === undefined ? {} : { value: { value } }) })
test('AX labels sharing a field name are not additional form controls', () => {
  const actual = submenuFormAccessibility([
    axNode('Draft Text', 'textbox', 'Preserved Draft 雪'),
    axNode('Draft Text', 'StaticText'),
    axNode('Draft Text', 'InlineTextBox'),
    axNode('Language', 'combobox', '日本語'),
    axNode('Region', 'combobox', 'Europe'),
    axNode('Remove Red', 'button'),
    axNode('Draft Text', 'textbox', 'Hidden Value', true),
  ])
  assert.deepEqual(actual, [
    { name: 'Draft Text', role: 'textbox', value: 'Preserved Draft 雪' },
    { name: 'Language', role: 'combobox', value: '日本語' },
    { name: 'Region', role: 'combobox', value: 'Europe' },
    { name: 'Remove Red', role: 'button', value: null },
  ])
})
test('AX extraction keeps duplicate interactive controls visible to caller validation', () => {
  const actual = submenuFormAccessibility([axNode('Draft Text', 'textbox', 'One'), axNode('Draft Text', 'textbox', 'Two')])
  assert.equal(actual.length, 2)
})
