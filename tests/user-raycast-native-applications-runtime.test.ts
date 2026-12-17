import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error First-party native helper builder.
import { buildUserRaycastApplications } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error Cleanup owns the exact child object, not a borrowed PID.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import { createUserRaycastApplicationReader, type NativeApplicationRequest } from '../src/user-raycast-applications.ts'
import { snapshotUserRaycastApplicationInfo, snapshotUserRaycastApplications } from '../src/user-raycast-contract.ts'

// Test selection only: this marker never establishes process ownership or launch authority.
const ownedRoot = process.env.TOCKTEAM_OWNED_CHECK_ROOT
const enabled = process.platform === 'darwin' && ownedRoot?.includes('.noindex-')
const escapeXML = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

test('the packaged macOS read helper and its bounded Host executor handle controlled data', { skip: enabled ? false : 'Requires a separately authorized owned macOS verification run', timeout: 90000 }, async t => {
  const root = mkdtempSync(join(ownedRoot!, 'native-applications-')), output = join(root, 'runtime'), apps = join(root, 'Applications')
  mkdirSync(apps)
  await buildUserRaycastApplications(output)
  const binary = join(output, 'applications-helper')
  assert.equal(existsSync(binary), true)
  const appPath = join(apps, 'Fixture & Café.app'), contents = join(appPath, 'Contents')
  mkdirSync(contents, { recursive: true })
  const info = `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>CFBundleName</key><string>Fixture</string><key>CFBundleDisplayName</key><string>${escapeXML('Café Fixture')}</string><key>CFBundleIdentifier</key><string>com.example.fixture</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>`
  writeFileSync(join(contents, 'Info.plist'), info)
  const expected = { name: 'Fixture', path: appPath, bundleId: 'com.example.fixture', localizedName: 'Café Fixture' }
  const query = async (request: NativeApplicationRequest, signal: AbortSignal): Promise<unknown> => {
    let complete!: (error: Error | null, stdout: string) => void
    const pending = new Promise<string>((resolve, reject) => { complete = (error, stdout) => { if (error) reject(error); else resolve(stdout) } })
    void pending.catch(() => {})
    const child = execFile(binary, [], { encoding: 'utf8', shell: false, signal, timeout: 10000, maxBuffer: 65537 }, (error, stdout) => complete(error, stdout))
    try {
      child.stdin?.on('error', () => {})
      // Holding only the test input lets the supported native journal observe the exact helper.
      await new Promise(resolve => setTimeout(resolve, 1500))
      child.stdin?.end(JSON.stringify(request))
      return JSON.parse(await pending) as unknown
    } finally { await stopOwnedChild(child) }
  }
  const reader = createUserRaycastApplicationReader({ helperPath: binary, roots: () => [apps], query })
  t.after(() => reader.close())
  const read = reader.forSession('view'), signal = new AbortController().signal

  await t.test('a private preference lookup reads the selected bundle itself and preserves its exact path spelling', async () => {
    assert.deepEqual(await reader.application(appPath, () => true, signal), expected)
    await assert.rejects(query({ kind: 'info', path: join(apps, 'Missing.app') }, signal))
    await assert.rejects(query({ kind: 'info', path: appPath, executable: '/bin/sh' } as NativeApplicationRequest, signal), error => (error as { code?: unknown }).code === 2)
  })

  await t.test('native enumeration reads bounded application metadata without loading app code', async () => {
    const nested = join(contents, 'Nested.app'); mkdirSync(nested)
    for (const value of [await read({ kind: 'all' }, () => true, signal), await query({ kind: 'all', roots: [apps, apps] }, signal)]) {
      const found = snapshotUserRaycastApplications(value)
      assert.ok(found); assert.equal(found.length, 1)
      // Foundation and Node can spell the same APFS filename differently; prove both data and file identity.
      assert.deepEqual({ ...found[0], path: found[0]!.path.normalize('NFC') }, expected)
      const actual = statSync(found[0]!.path, { bigint: true }), original = statSync(appPath, { bigint: true })
      assert.deepEqual([actual.dev, actual.ino], [original.dev, original.ino])
    }
    assert.equal(readFileSync(join(contents, 'Info.plist'), 'utf8'), info)
  })
  await t.test('bounded nonessential plist data does not hide otherwise valid app metadata', async () => {
    const larger = join(root, 'Larger Applications'), largerApp = join(larger, 'Larger.app'), largerContents = join(largerApp, 'Contents')
    mkdirSync(largerContents, { recursive: true })
    writeFileSync(join(largerContents, 'Info.plist'), info.replace('</dict>', '<key>FixturePadding</key><string>'+ 'x'.repeat(70000)+'</string></dict>'))
    assert.deepEqual(await query({ kind: 'all', roots: [larger] }, signal), [{ ...expected, path: largerApp }])
  })
  await t.test('public macOS suitability and default queries use a disposable document without opening it', async () => {
    const path = join(root, 'Fixture Document.txt'); writeFileSync(path, 'Fixture only')
    const suitable = await read({ kind: 'suitable', path }, () => true, signal)
    const selected = await read({ kind: 'default', path }, () => true, signal)
    assert.ok(snapshotUserRaycastApplications(suitable))
    assert.ok(selected === null || snapshotUserRaycastApplicationInfo(selected))
    assert.equal(readFileSync(path, 'utf8'), 'Fixture only')
  })
  await t.test('frontmost is an OS metadata query, not a fabricated application name', async () => {
    const value = await reader.forSession('menu-bar')({ kind: 'frontmost' }, () => true, signal)
    assert.ok(value === null || snapshotUserRaycastApplicationInfo(value))
  })
  await t.test('the native parser independently refuses extra authority and noncanonical paths', async () => {
    for (const request of [{ kind: 'all', roots: [apps], executable: '/bin/sh' }, { kind: 'suitable', path: '/tmp/../file' }, { kind: 'frontmost', excludeProcessId: true }]) {
      await assert.rejects(query(request as NativeApplicationRequest, signal), error => (error as { code?: unknown }).code === 2)
    }
  })
  await t.test('oversized and linked plist metadata are rejected without following or truncating it', async () => {
    const badRoot = join(root, 'Bad Applications'), badApp = join(badRoot, 'Bad.app'), badContents = join(badApp, 'Contents')
    mkdirSync(badContents, { recursive: true }); writeFileSync(join(badContents, 'Info.plist'), 'x'.repeat(1024 * 1024 + 1))
    await assert.rejects(query({ kind: 'all', roots: [badRoot] }, signal), error => (error as { code?: unknown }).code === 3)
    const linkedRoot = join(root, 'Linked Applications'), linkedContents = join(linkedRoot, 'Linked.app', 'Contents')
    mkdirSync(linkedContents, { recursive: true }); symlinkSync(join(contents, 'Info.plist'), join(linkedContents, 'Info.plist'))
    await assert.rejects(query({ kind: 'all', roots: [linkedRoot] }, signal), error => (error as { code?: unknown }).code === 4)
    await assert.rejects(query({ kind: 'info', path: join(linkedRoot, 'Linked.app') }, signal), error => (error as { code?: unknown }).code === 4)
    assert.equal(readFileSync(join(contents, 'Info.plist'), 'utf8'), info)
  })
  await t.test('the production pipe executor delivers JSON and drains its exact child on cancellation', async () => {
    // The test root may inherit "type": "module" from the checkout. This helper uses require().
    const fake = join(root, 'fake-applications-helper.cjs'), started = join(root, 'fake-started')
    const code = `#!${process.execPath}\nconst fs=require('node:fs');let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',value=>input+=value);process.stdin.on('end',()=>{const request=JSON.parse(input);if(request.kind==='frontmost'){fs.writeFileSync(${JSON.stringify(started)},'ready');setInterval(()=>{},1000)}else process.stdout.write(JSON.stringify([${JSON.stringify(expected)}]))});\n`
    writeFileSync(fake, code); chmodSync(fake, 0o700)
    const pipe = createUserRaycastApplicationReader({ helperPath: fake, roots: () => [apps] }); t.after(() => pipe.close())
    assert.deepEqual(await pipe.forSession('view')({ kind: 'all' }, () => true, signal), [expected])
    const abort = new AbortController(), pending = pipe.forSession('menu-bar')({ kind: 'frontmost' }, () => true, abort.signal)
    const settled = assert.rejects(pending, /no longer current/)
    const deadline = performance.now() + 4000
    while (!existsSync(started) && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.equal(existsSync(started), true)
    abort.abort(); await settled; await pipe.close()
  })
})
