import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertIcon } from '../src/user-raycast-alert-contract.ts'
import { resolveUserRaycastAlertArtwork } from '../src/user-raycast-alert-artwork.ts'
import { createUserRaycastMarkdownImageResources } from '../src/user-raycast-markdown-image-resources.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { snapshotUserRaycastAlertArtwork } from '../src/user-raycast-alert-artwork-contract.ts'
import { userRaycastAlertDocument } from '../src/user-raycast-alert-document.ts'
import { canonicalUserRaycastSVG } from '../src/user-raycast-svg.ts'

test('confirmation icons accept Finder sources and a single appearance with ordinary fallback', () => {
  const path = '/fixture/资料/Editor.app', fallback = 'https://images.example.test/fallback.png'
  const icon = { source: { dark: { fileIcon: path } }, fallback: { light: fallback }, mask: 'circle', tintColor: null } satisfies UserRaycastAlertIcon
  assert.deepEqual(snapshotUserRaycastAlertOptions({ title: 'Keep Working?', icon }).request.icon, {
    source: { light: { fileIcon: path }, dark: { fileIcon: path } }, fallback: { light: fallback, dark: fallback }, mask: 'circle', tintColor: null,
  })
})

test('unavailable private artwork keeps the confirmation question and actions without a resource', () => {
  const request = snapshotUserRaycastAlertOptions({ title: 'Keep Working?', icon: 'https://images.example.test/missing.png', primaryAction: { title: 'Continue' } }).request
  assert.equal(snapshotUserRaycastAlertArtwork(null), null)
  const html = userRaycastAlertDocument(request, { mode: 'dark', skinId: null, revision: 1 }, null)
  assert.match(html, /Keep Working\?/u); assert.match(html, />Continue<\/button>/u)
  assert.doesNotMatch(html, /id="alert-art|images\.example\.test/u)
  assert.throws(() => snapshotUserRaycastAlertOptions({ title: 'Invalid Public Input', icon: null }), /Invalid alert/u)
})

test('confirmation artwork resolves only its selected remote and Finder appearance through the shared collection', async t => {
  const calls: string[] = []
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    fetch: async source => { calls.push(String(source)); return new Response(Buffer.from(fileIconPNG.split(',')[1]!, 'base64')) },
    fileIcon: async path => { calls.push(path); return fileIconPNG },
  })
  t.after(() => resources.close())
  const icon = snapshotUserRaycastAlertOptions({ title: 'Remote Question', icon: {
    source: { light: 'https://images.example.test/unused.png', dark: 'https://images.example.test/selected.png' },
    fallback: { dark: { fileIcon: '/fixture/Fallback.app' } }, mask: 'circle', tintColor: null,
  } }).request.icon!
  assert.deepEqual(await resolveUserRaycastAlertArtwork(icon, '/not-read', new AbortController().signal, 'dark', resources), {
    source: fileIconPNG, fallback: fileIconPNG, mask: 'circle', tintColor: null,
  })
  assert.deepEqual(calls, ['https://images.example.test/selected.png', '/fixture/Fallback.app'])
})

test('Finder confirmation inputs are closed data and never invoke source accessors', () => {
  let getterReads = 0
  const getter = Object.defineProperty({}, 'fileIcon', { enumerable: true, get() { getterReads++; return '/fixture/App.app' } })
  for (const icon of [
    getter, { source: { dark: getter } }, { source: { fileIcon: '/fixture/App.app', extra: true } },
    { fileIcon: 'relative.app' }, { fileIcon: '/fixture/../App.app' }, { fileIcon: '/fixture//App.app' },
    { fileIcon: '/fixture/App.app', source: 'asset.png' }, { source: { dark: { fileIcon: '/fixture/App.app' }, extra: true } },
    { fileIcon: '/fixture/App.app', [Symbol('private')]: true },
  ]) assert.throws(() => snapshotUserRaycastAlertOptions({ title: 'Invalid Source', icon }), /Invalid alert/u)
  assert.equal(getterReads, 0)
  assert.throws(() => snapshotUserRaycastAlertArtwork({ source: { dark: { fileIcon: '/fixture/App.app' } } }), /artwork/u)
})

test('operational image failure remains optional while cancellation rejects the artwork wait', async t => {
  for (const primaryFails of [false, true]) {
    const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
      fetch: async source => String(source).includes(primaryFails ? 'primary' : 'fallback')
        ? new Response('', { status: 404 }) : new Response(Buffer.from(fileIconPNG.split(',')[1]!, 'base64')),
    })
    t.after(() => resources.close())
    const icon = { source: 'https://images.example.test/primary.png', fallback: 'https://images.example.test/fallback.png', mask: 'circle' as const }
    assert.deepEqual(await resolveUserRaycastAlertArtwork(icon, '/not-read', new AbortController().signal, 'light', resources), { source: fileIconPNG, mask: 'circle' })
  }
  const failed = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fetch: async () => new Response('', { status: 404 }) })
  t.after(() => failed.close())
  assert.equal(await resolveUserRaycastAlertArtwork('https://images.example.test/missing.png', '/not-read', new AbortController().signal, 'dark', failed), null)

  let started!: () => void, release!: (value: unknown) => void
  const entered = new Promise<void>(resolve => { started = resolve })
  const held = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fileIcon: async () => { started(); return new Promise(resolve => { release = resolve }) } })
  t.after(() => { held.close(); release?.(fileIconPNG) })
  const controller = new AbortController(), pending = resolveUserRaycastAlertArtwork({ fileIcon: '/fixture/App.app' }, '/not-read', controller.signal, 'dark', held)
  await entered; controller.abort()
  await assert.rejects(pending, /current|abort/u)
  release(fileIconPNG)
})

test('unsupported sources remain invalid when their admitted counterpart is unavailable', async t => {
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    fetch: async source => String(source).includes('ready') ? new Response(Buffer.from(fileIconPNG.split(',')[1]!, 'base64')) : new Response('', { status: 404 }),
  })
  t.after(() => resources.close())
  const signal = new AbortController().signal, invalid = 'javascript:unsupported', missing = 'https://images.example.test/missing.png', ready = 'https://images.example.test/ready.png'
  for (const icon of [{ source: invalid, fallback: missing }, { source: missing, fallback: invalid }]) {
    await assert.rejects(resolveUserRaycastAlertArtwork(icon, '/not-read', signal, 'dark', resources), /Invalid or unsupported confirmation artwork/u)
  }
  for (const icon of [{ source: invalid, fallback: ready }, { source: ready, fallback: invalid }]) {
    assert.deepEqual(await resolveUserRaycastAlertArtwork(icon, '/not-read', signal, 'dark', resources), { source: fileIconPNG })
  }
})

test('confirmation artwork follows a bundled dark variant and keeps an explicit fallback source', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alert-dark-asset-'))
  const svg = (color: string) => '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="'+color+'"/></svg>'
  const data = (color: string) => canonicalUserRaycastSVG('data:image/svg+xml;base64,' + Buffer.from(svg(color)).toString('base64'))
  const signal = new AbortController().signal, resources = createUserRaycastMarkdownImageResources(root, () => {})
  t.after(() => { resources.close(); rmSync(root, { recursive: true }) })
  writeFileSync(join(root, 'icon.svg'), svg('#000000'))
  writeFileSync(join(root, 'icon@dark.svg'), svg('#ffffff'))
  const icon = { source: 'icon.svg', fallback: { dark: 'icon.svg' } } satisfies UserRaycastAlertIcon
  for (const pool of [undefined, resources]) {
    assert.deepEqual(await resolveUserRaycastAlertArtwork(icon, root, signal, 'light', pool), { source: data('#000000'), fallback: data('#000000') })
    assert.deepEqual(await resolveUserRaycastAlertArtwork(icon, root, signal, 'dark', pool), { source: data('#ffffff'), fallback: data('#000000') })
  }
})
