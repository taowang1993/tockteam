import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastDeepLinkProtocol, parseUserRaycastDeepLink, userRaycastDeepLinkArguments, USER_RAYCAST_DEEP_LINK_MAX_BYTES } from '../src/user-raycast-deep-link.ts'

test('single-instance command URLs stay separate, bounded and deduplicated without evaluating extra-data accessors', () => {
  const link = 'tockteam://extensions/Studio/translate_now/run', malformed = 'tockteam:unknown'
  assert.deepEqual(userRaycastDeepLinkArguments(['electron', '/workspace', link, malformed, link, 'tocktutor://open'], { tockTeamCommandUrls: [link, 'tockteam:other', 'https://invalid.test'] }), [link, malformed, 'tockteam:other'])
  let reads = 0
  assert.deepEqual(userRaycastDeepLinkArguments([], { get tockTeamCommandUrls() { reads++; return [link] } }), [])
  const values = [link]; Object.defineProperty(values, '0', { get() { reads++; return link } })
  assert.deepEqual(userRaycastDeepLinkArguments([], { tockTeamCommandUrls: values }), [])
  assert.equal(reads, 0)
  assert.deepEqual(userRaycastDeepLinkArguments(Array(128).fill('/ignored').concat(link), undefined), [])
  assert.deepEqual(userRaycastDeepLinkArguments([], { tockTeamCommandUrls: Array(17).fill(link) }), [])
})

test('classifies the owned protocol before parsing, including malformed owned links', () => {
  for (const value of ['tockteam:', 'TOCKTEAM://unknown', 'ToCkTeAm:garbage']) assert.equal(isUserRaycastDeepLinkProtocol(value), true)
  for (const value of [null, 1, 'raycast://extensions/a/b/c', 'com.raycast://extensions/a/b/c', 'tocktutor://x', 'https://example.test', ' tockteam://extensions/a/b/c', 'tockteamx://extensions/a/b/c', 'tocKteam://extensions/a/b/c']) assert.equal(isUserRaycastDeepLinkProtocol(value), false)
})

test('query decoding preserves plus, empty text and exact manual launch intent without coercing callers', () => {
  const base = 'TOCKTEAM://EXTENSIONS/Studio/translate_now/run'
  assert.deepEqual(parseUserRaycastDeepLink(base + '?fallbackText=++%2B+%E9%9B%AA++&launchType=userInitiated'), {
    name: 'run', type: 'userInitiated', extensionName: 'translate_now', ownerOrAuthorName: 'Studio', fallbackText: '  + 雪  ',
  })
  assert.equal(parseUserRaycastDeepLink(base + '?fallbackText')?.fallbackText, '')
  for (const query of ['fallbackText=%FF', 'fallbackText=%', 'fallbackText=%00', 'fallbackText=x&', 'launchType=', '=value']) assert.equal(parseUserRaycastDeepLink(base + '?' + query), undefined, query)
  let reads = 0
  assert.equal(parseUserRaycastDeepLink({ toString() { reads++; return base } }), undefined)
  assert.equal(reads, 0)
})

test('decoded UTF-8 and combined launch budgets bound owner, argument keys, values and fallback text', () => {
  const link = (owner: string, args?: object, fallback?: string) => `tockteam://extensions/${encodeURIComponent(owner)}/translate_now/run?${[
    ...(args === undefined ? [] : ['arguments=' + encodeURIComponent(JSON.stringify(args))]), ...(fallback === undefined ? [] : ['fallbackText=' + encodeURIComponent(fallback)]),
  ].join('&')}`
  assert.ok(parseUserRaycastDeepLink(link('é'.repeat(512))))
  assert.equal(parseUserRaycastDeepLink(link('é'.repeat(513))), undefined)
  assert.ok(parseUserRaycastDeepLink(link('Studio', { ['x'.repeat(255)]: '🙂'.repeat(4096) })))
  assert.equal(parseUserRaycastDeepLink(link('Studio', { ['x'.repeat(256)]: '' })), undefined)
  assert.equal(parseUserRaycastDeepLink(link('Studio', { ['é'.repeat(128)]: '' })), undefined)
  assert.equal(parseUserRaycastDeepLink(link('Studio', { value: '🙂'.repeat(4096) + 'x' })), undefined)
  assert.ok(parseUserRaycastDeepLink(link('Studio', {}, '🙂'.repeat(4096))))
  assert.equal(parseUserRaycastDeepLink(link('Studio', {}, '🙂'.repeat(4096) + 'x')), undefined)
  assert.equal(parseUserRaycastDeepLink(link('Studio', { a: 'a'.repeat(16384), b: 'b'.repeat(16384), c: 'c'.repeat(16384) }, 'd'.repeat(16384))), undefined)
  assert.equal(parseUserRaycastDeepLink('tockteam://extensions/Studio/translate_now/run?arguments=%7B%22value%22%3A%22%5Cud800%22%7D'), undefined)
})

test('parses one command link into an immutable launch snapshot with exact decoded values', () => {
  const link = 'ToCkTeAm://extensions/%E7%8C%AB%E5%92%AA%20%E7%A0%94%E7%A9%B6/translate_now/Run-Report?arguments=%7B%22query%22%3A%22%20%E9%9B%AA%2B%E8%8C%B6%20%22%7D&fallbackText=%20%E6%8C%89%E5%8E%9F%E6%A0%B7%20&launchType=background'
  const parsed = parseUserRaycastDeepLink(link)
  assert.deepEqual(parsed, { name: 'Run-Report', type: 'background', extensionName: 'translate_now', ownerOrAuthorName: '猫咪 研究', arguments: { query: ' 雪+茶 ' }, fallbackText: ' 按原样 ' })
  assert.ok(Object.isFrozen(parsed))
  assert.ok(Object.isFrozen(parsed?.arguments))
  assert.throws(() => { if (parsed?.arguments) (parsed.arguments as Record<string, string>).query = 'changed' }, TypeError)
  assert.equal(parseUserRaycastDeepLink('tockteam://extensions/Studio/translate_now/run?fallbackText=' )?.fallbackText, '')
})

test('decodes owner data exactly once while keeping extension and command names canonical', () => {
  assert.deepEqual(parseUserRaycastDeepLink('tockteam://extensions/Team%2FGroup%252FName/translate_now/do_it'), {
    name: 'do_it', type: 'userInitiated', extensionName: 'translate_now', ownerOrAuthorName: 'Team/Group%2FName',
  })
  assert.equal(parseUserRaycastDeepLink('tockteam://extensions/Studio/Translate_now/run'), undefined)
  assert.equal(parseUserRaycastDeepLink('tockteam://extensions/Studio/translate_now/%2Frun'), undefined)
})

test('rejects non-command URLs and unsafe URL structure', () => {
  for (const link of [
    'raycast://extensions/Studio/translate_now/run', 'tockteam://unknown/Studio/translate_now/run',
    'tockteam://extensions/Studio/translate_now', 'tockteam://extensions/Studio/translate_now/run/extra',
    'tockteam://user:pass@extensions/Studio/translate_now/run', 'tockteam://extensions:44/Studio/translate_now/run',
    'tockteam://extensions/Studio/translate_now/run#part', 'tockteam://extensions/Studio/translate_now/run\\extra',
    'tockteam://extensions/./translate_now/run', 'tockteam://extensions/Studio/%2E%2E/run',
    'tockteam://extensions/%ZZ/translate_now/run', 'tockteam://extensions/%FF/translate_now/run',
    'tockteam://extensions/Studio/translate_now/run%0A', 'tockteam://extensions/%20/translate_now/run',
  ]) assert.equal(parseUserRaycastDeepLink(link), undefined, link)
  assert.equal(parseUserRaycastDeepLink(4), undefined)
  assert.equal(parseUserRaycastDeepLink(`tockteam://extensions/Studio/translate_now/run?fallbackText=${'a'.repeat(USER_RAYCAST_DEEP_LINK_MAX_BYTES)}`), undefined)
  assert.equal(parseUserRaycastDeepLink(`tockteam://extensions/Studio/translate_now/run${'a'.repeat(USER_RAYCAST_DEEP_LINK_MAX_BYTES)}`), undefined)
  assert.equal(parseUserRaycastDeepLink('tockteam://extensions/Studio/translate_now/run\uD800'), undefined)
})

test('accepts only unique known query fields and valid scalar arguments', () => {
  for (const query of [
    'extra=x', 'launchContext=%7B%7D', 'context=%7B%7D', 'draftValues=%7B%7D',
    'launchType=manual', 'launchType=userInitiated&launchType=background', 'fallbackText=x&fallbackText=y',
    'arguments=%7B%7D&%61rguments=%7B%7D', 'arguments=%5B%5D', 'arguments=null', 'arguments=%22text%22',
    'arguments=%7B%22x%22%3A1%7D', 'arguments=%7B%22x%22%3Anull%7D', 'arguments=%7B%22a%22%3A%22%22%2C%22b%22%3A%22%22%2C%22c%22%3A%22%22%2C%22d%22%3A%22%22%7D',
    'arguments=%7B%22x%22%3A%22%F0%28%8C%28%22%7D', 'arguments=%7B%22x%22%3A%22ok%22%7D&bad=%ZZ',
  ]) assert.equal(parseUserRaycastDeepLink(`tockteam://extensions/Studio/translate_now/run?${query}`), undefined, query)

  const parsed = parseUserRaycastDeepLink('tockteam://extensions/Studio/translate_now/run?arguments=%7B%22__proto__%22%3A%22own-data%22%7D')
  assert.ok(parsed)
  assert.equal(Object.getPrototypeOf(parsed.arguments), Object.prototype)
  assert.equal(Object.hasOwn(parsed.arguments ?? {}, '__proto__'), true)
  assert.equal(({} as { polluted?: string }).polluted, undefined)
  assert.equal(parseUserRaycastDeepLink(`tockteam://extensions/Studio/translate_now/run?arguments=${encodeURIComponent(JSON.stringify({ x: 'a'.repeat(16385) }))}`), undefined)
  assert.equal(parseUserRaycastDeepLink(`tockteam://extensions/Studio/translate_now/run?fallbackText=${'a'.repeat(16385)}`), undefined)
})
