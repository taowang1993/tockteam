import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'

const args = [
  { name: 'query', type: 'text', placeholder: 'Search Query', required: true },
  { name: 'secret', type: 'password', placeholder: 'Password' },
  { name: 'category', type: 'dropdown', placeholder: 'Category', data: [{ title: 'Code', value: 'code' }, { title: 'Programming', value: 'code' }] },
]

test('only approved current command metadata supplies inert argument fields across disable, update and recovery', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-argument-install-')), source = join(root, 'source'), installed = join(root, 'installed')
  t.after(() => rmSync(root, { recursive: true, force: true })); mkdirSync(source)
  const install = new UserRaycastInstall(installed), manifest = { name: 'argument-source', title: 'Offline Arguments', commands: [{ name: 'show', title: 'Search Fixture', mode: 'view', arguments: args }] }
  const saveManifest = (value: object) => writeFileSync(join(source, 'package.json'), JSON.stringify(value))
  saveManifest(manifest); writeFileSync(join(source, 'show.js'), "throw Error('Inert metadata must never import this command')")
  assert.equal(install.launchInfo(), undefined)
  const candidate = install.prepare(source, 'show')
  assert.equal(install.launchInfo(), undefined, 'A staged command is not approved metadata')
  install.approve(candidate.digest)
  const beforeTrust = readFileSync(join(installed, 'trust.json')), beforeCommand = readFileSync(join(installed, 'current/show.js'))
  const expected = { digest: candidate.digest, command: 'show', title: 'Search Fixture', arguments: args.map(argument => ({ name: argument.name, type: argument.type, placeholder: argument.placeholder, required: argument.required === true, ...('data' in argument ? { data: argument.data } : {}) })) }
  assert.deepEqual(install.launchInfo(), expected)
  assert.deepEqual(readFileSync(join(installed, 'trust.json')), beforeTrust); assert.deepEqual(readFileSync(join(installed, 'current/show.js')), beforeCommand)
  install.enable(); assert.deepEqual(install.launchInfo(), expected)
  install.disable(); assert.deepEqual(install.launchInfo(), expected)
  saveManifest({ ...manifest, commands: [{ ...manifest.commands[0], title: 'Unapproved Source Change', arguments: [] }] })
  assert.deepEqual(install.launchInfo(), expected, 'Live source is not the approved metadata owner')
  const updated = install.prepare(source, 'show'); install.approve(updated.digest)
  assert.deepEqual(install.launchInfo(), { digest: updated.digest, command: 'show', title: 'Unapproved Source Change', arguments: [] })
  install.recoverPrevious(); assert.deepEqual(install.launchInfo(), expected)
  writeFileSync(join(installed, 'current/show.js'), 'Changed without approval')
  assert.equal(install.launchInfo(), undefined, 'Changed current bytes cannot supply reviewed input metadata')
})

test('inert metadata reads preserve the existing 4 KiB selection-record bound', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-argument-selection-')), source = join(root, 'source'), installed = join(root, 'installed')
  t.after(() => rmSync(root, { recursive: true, force: true })); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'selection-bound', title: 'Offline', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(source, 'show.js'), "throw Error('Must not execute')")
  const install = new UserRaycastInstall(installed), candidate = install.prepare(source, 'show'); install.approve(candidate.digest)
  const path = join(installed, 'current/selection.json'), before = readFileSync(path)
  writeFileSync(path, Buffer.concat([before, Buffer.alloc(4096, 32)]))
  assert.equal(install.launchInfo(), undefined, 'A padded oversized selection must not be admitted as approved metadata')
  assert.equal(install.status().installed, false)
  assert.throws(() => readFiles(join(installed, 'current')), /bound|oversized/, 'Reserved selection metadata keeps its 4 KiB read bound, not only its acceptance bound')
})
