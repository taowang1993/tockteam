import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { BrowserWindow } from 'electron'
import type { FileDialogOptions } from '../src/user-raycast-file-picker.ts'
import { runUserRaycastMacFileDialog } from '../src/user-raycast-file-picker-mac.ts'

type Begin = Parameters<typeof runUserRaycastMacFileDialog>[3]

test('the file dialog bridge is signed for both Mac architectures without opening a panel', { skip: process.platform !== 'darwin', timeout: 95_000 }, async () => {
  const { buildUserRaycastMacFileDialog } = await import(new URL('../scripts/user-raycast-file-dialog-build.mjs', import.meta.url).href)
  const { createUserRaycastOwnedTemporary } = await import(new URL('../scripts/user-raycast-owned-temporary.mjs', import.meta.url).href)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-file-dialog-build.noindex-'))
  const owned = createUserRaycastOwnedTemporary(root)
  owned.pin()
  try {
    await buildUserRaycastMacFileDialog(root)
    assert.deepEqual(readdirSync(root), ['file-dialog-native.node'])
    const path = join(root, 'file-dialog-native.node')
    const architectures = execFileSync('/usr/bin/lipo', ['-archs', path], { encoding: 'utf8' })
    assert.deepEqual(architectures.trim().split(/\s+/).sort(), ['arm64', 'x86_64'])
    execFileSync('/usr/bin/codesign', ['--verify', '--strict', '--all-architectures', path])
  } finally {
    owned.remove()
    assert.equal(existsSync(root), false)
  }
})

function fakeWindow(handle: Buffer, onRead: () => void = () => {}) {
  return {
    getNativeWindowHandle() { onRead(); return handle },
  } as Pick<BrowserWindow, 'getNativeWindowHandle'>
}

function pending(promise: Promise<unknown>) {
  return Promise.race([
    promise.then(() => false, () => false),
    Promise.resolve().then(() => true),
  ])
}

test('pre-aborted requests do not read the native handle or start a panel', async () => {
  const controller = new AbortController()
  const reason = new Error('already canceled')
  controller.abort(reason)
  let reads = 0
  let starts = 0
  const begin: Begin = () => { starts++; return () => {} }

  await assert.rejects(runUserRaycastMacFileDialog(
    fakeWindow(Buffer.from([1, 2]), () => { reads++ }),
    ['openFile'],
    controller.signal,
    begin,
    () => {},
  ), error => error === reason)

  assert.equal(reads, 0)
  assert.equal(starts, 0)
})

test('starts with the native handle and combined flags, then returns the native result', async () => {
  const handle = Buffer.from([3, 4, 5])
  const controller = new AbortController()
  const result = { paths: ['/tmp/example'] }
  let seenHandle: Buffer | undefined
  let seenFlags = 0
  let complete: ((result?: unknown) => void) | undefined
  let cancelCalls = 0
  const begin: Begin = (nativeHandle, flags, done) => {
    seenHandle = nativeHandle
    seenFlags = flags
    complete = done
    return () => { cancelCalls++ }
  }

  const promise = runUserRaycastMacFileDialog(
    fakeWindow(handle),
    ['openFile', 'openDirectory', 'showHiddenFiles', 'multiSelections'] as Readonly<FileDialogOptions['properties']>,
    controller.signal,
    begin,
    () => {},
  )

  assert.equal(seenHandle, handle)
  assert.equal(seenFlags, 15)
  assert.equal(cancelCalls, 0)
  complete!(result)
  assert.equal(await promise, result)
})

test('aborting an open panel calls its original cancel once and waits for native completion', async () => {
  const controller = new AbortController()
  const result = { paths: [] }
  let complete: ((result?: unknown) => void) | undefined
  let cancelCalls = 0
  const begin: Begin = (_handle, _flags, done) => {
    complete = done
    return () => { cancelCalls++ }
  }
  const promise = runUserRaycastMacFileDialog(
    fakeWindow(Buffer.from([6])), ['openFile'], controller.signal, begin, () => {},
  )

  controller.abort()
  controller.abort()
  assert.equal(cancelCalls, 1)
  assert.equal(await pending(promise), true)
  complete!(result)
  assert.equal(await promise, result)
})

test('a failed cancel reports the failure but keeps the request pending until completion', async () => {
  const controller = new AbortController()
  const result = { paths: ['/tmp/finished'] }
  const failure = new Error('cancel failed')
  let complete: ((result?: unknown) => void) | undefined
  let diagnostics = 0
  const begin: Begin = (_handle, _flags, done) => {
    complete = done
    return () => { throw failure }
  }
  const promise = runUserRaycastMacFileDialog(
    fakeWindow(Buffer.from([7])), ['openDirectory'], controller.signal, begin, () => { diagnostics++ },
  )

  controller.abort()
  assert.equal(diagnostics, 1)
  assert.equal(await pending(promise), true)
  complete!(result)
  assert.equal(await promise, result)
})

test('aborting after native completion does not cancel the completed panel', async () => {
  const controller = new AbortController()
  const result = { paths: ['/tmp/done'] }
  let complete: ((result?: unknown) => void) | undefined
  let cancelCalls = 0
  const begin: Begin = (_handle, _flags, done) => {
    complete = done
    return () => { cancelCalls++ }
  }
  const promise = runUserRaycastMacFileDialog(
    fakeWindow(Buffer.from([8])), ['openFile'], controller.signal, begin, () => {},
  )

  complete!(result)
  assert.equal(await promise, result)
  controller.abort()
  assert.equal(cancelCalls, 0)
})

test('rejects when the native callback reports an invalid result', async () => {
  const controller = new AbortController()
  let complete: ((result?: unknown) => void) | undefined
  const begin: Begin = (_handle, _flags, done) => {
    complete = done
    return () => {}
  }
  const promise = runUserRaycastMacFileDialog(
    fakeWindow(Buffer.from([9])), ['openFile'], controller.signal, begin, () => {},
  )

  complete!(undefined)
  await assert.rejects(promise, /File selection is unavailable/)
})
