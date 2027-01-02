import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  LAUNCHER_COMPOSITION,
  launcherShortcutMatches,
  launcherShortcutAriaLabel,
  launcherShortcutLabel,
  launcherEffectiveScrollBehavior,
  launcherSelectedResultId,
  normalizeLauncherLocale,
  parseLauncherSurfaceSettings,
  type LauncherSurfaceSettings,
} from '../src/launcher-contract.ts'
import { launcherSettingDisposition } from '../src/launcher-settings-model.ts'

const launcherSource = readFileSync(new URL('../src/launcher.ts', import.meta.url), 'utf8')
const mainSource = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')
const launcherHtml = readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8')
const launcherStyles = readFileSync(new URL('../plugins/skins/src/client/tailwind.css', import.meta.url), 'utf8')

test('surface projection has bounded locale, appearance, interaction, and provider status facts', () => {
  const projection = parseLauncherSurfaceSettings({
    doubleClickBehavior: 'invokeSearchResultItem',
    dragAndDropEnabled: false,
    fuzziness: 0.5,
    history: [],
    historyEnabled: true,
    historyLimit: 10,
    hideWindowOn: ['blur', 'afterInvocation'],
    locale: 'zh-CN',
    maxSearchResultItems: 50,
    placeholder: '搜索 TockTeam',
    preserveUserInput: true,
    providerStatuses: LAUNCHER_COMPOSITION.extensionIds.map(extensionId => ({ extensionId, state: 'ready' as const })),
    searchBarAppearance: 'auto',
    searchBarSize: 'large',
    searchEngineId: 'fuzzysort',
    searchResultLayout: 'compact',
    scrollBehavior: 'smooth',
    showSearchIcon: true,
    singleClickBehavior: 'selectSearchResultItem',
  })
  assert.equal(projection.locale, 'zh-CN')
  assert.deepEqual(projection.hideWindowOn, ['blur', 'afterInvocation'])
  assert.equal(projection.providerStatuses.at(-1)?.extensionId, 'Workflow')
  assert.equal(Object.isFrozen(projection.providerStatuses), true)
  assert.equal(Object.isFrozen(projection), true)
  assert.throws(() => parseLauncherSurfaceSettings({
    doubleClickBehavior: 'invokeSearchResultItem', dragAndDropEnabled: false, fuzziness: 0.5, history: [], historyEnabled: true, historyLimit: 10,
    locale: 'en-US', maxSearchResultItems: 50, placeholder: 'Search', preserveUserInput: true, providerStatuses: [{ extensionId: 'Workflow', state: 'ready', messageKey: 'unavailable' }],
    searchBarAppearance: 'auto', searchBarSize: 'large', searchEngineId: 'fuzzysort', searchResultLayout: 'compact', scrollBehavior: 'smooth', showSearchIcon: true, singleClickBehavior: 'selectSearchResultItem',
  }), /provider status/u)
  assert.equal(normalizeLauncherLocale('fr-FR'), 'en-US')
})

test('launcher surface defaults match the Tockbot search chrome', () => {
  const projection = parseLauncherSurfaceSettings({
    fuzziness: 0.5,
    history: [],
    historyEnabled: false,
    historyLimit: 10,
    maxSearchResultItems: 50,
    searchEngineId: 'fuzzysort',
  })
  assert.equal(projection.placeholder, 'Type here...')
  assert.equal(projection.showSearchIcon, false)
  assert.deepEqual(projection.hideWindowOn, ['blur', 'afterInvocation', 'escapePressed'])
})

test('launcher shortcut matching requires exact modifiers and supports finite provider shortcuts', () => {
  assert.equal(launcherShortcutMatches({ key: 'o', metaKey: true, ctrlKey: false, altKey: false, shiftKey: false }, 'Cmd+O', 'macOS'), true)
  assert.equal(launcherShortcutMatches({ key: 'o', metaKey: true, ctrlKey: false, altKey: true, shiftKey: false }, 'Cmd+O', 'macOS'), false)
  assert.equal(launcherShortcutMatches({ key: 'Enter', metaKey: false, ctrlKey: false, altKey: false, shiftKey: true }, 'Shift+Enter', 'Windows'), true)
  assert.equal(launcherShortcutMatches({ key: 'Enter', metaKey: false, ctrlKey: true, altKey: false, shiftKey: true }, 'Shift+Enter', 'Windows'), false)
  assert.equal(launcherShortcutLabel('Cmd+O', 'macOS'), 'Cmd+O')
  assert.equal(launcherShortcutAriaLabel('Cmd+O'), 'Meta+O')
  assert.equal(launcherShortcutAriaLabel('Ctrl+O'), 'Control+O')
  assert.equal(launcherShortcutAriaLabel('Shift+Enter'), 'Shift+Enter')
})

test('reopening clears a revoked trusted command instead of focusing its stale view', () => {
  const focus = launcherSource.slice(launcherSource.indexOf('focusSearchHandler = ():', launcherSource.indexOf('async function bootstrap')), launcherSource.indexOf('const rememberSearch ='))
  assert.match(focus, /if \(trustedView \|\| trustedOpening \|\| trustedInvocation \|\| firstUseView \|\| userView\) \{ closeLocalTool\(\); return \}/u)
  assert.doesNotMatch(focus, /trustedView\.focus/u)
})

test('startup theme and focus updates do not duplicate the first search', () => {
  assert.match(launcherSource, /if \(trustedView !== undefined\) \{ trustedView\.refreshTheme\(\); return \}/u)
  const themeStart = launcherSource.indexOf('launcherThemeRerender =')
  const themeEnd = launcherSource.indexOf("historyToggle.addEventListener('click'", themeStart)
  assert.ok(themeStart >= 0 && themeEnd > themeStart)
  const theme = launcherSource.slice(themeStart, themeEnd)
  assert.doesNotMatch(theme, /renderSearch\(/u)
  const focus = launcherSource.slice(launcherSource.indexOf('focusSearchHandler = ():', launcherSource.indexOf('async function bootstrap')), launcherSource.indexOf('const rememberSearch ='))
  assert.match(focus, /currentItems\.length === 0 && document\.documentElement\.dataset\.launcherReady === 'true'/u)
  const close = launcherSource.slice(launcherSource.indexOf('const closeLocalTool ='), launcherSource.indexOf('const hideLauncherControls ='))
  assert.match(close, /trustedView\.dispose\(\);\s*trustedView = undefined\b/u)
  assert.match(close, /if \(userView\) \{ userView\.dispose\(\); userView = undefined; if \(!options\.runtimeStopped\) void bridge\.userRaycastClose\(\)\.catch\(\(\) => undefined\) \}/u)
  const ready = launcherSource.slice(launcherSource.indexOf("if (message.type === 'ready')"), launcherSource.indexOf('trustedView?.update(message)'))
  assert.match(ready, /if \(!trustedOpening\) \{ closeTrusted\(\); return \}/u)
  assert.ok(ready.indexOf('if (!trustedOpening)') < ready.indexOf('firstUseView?.dispose()'), 'reject unowned readiness before disposing approval')
  assert.ok(ready.indexOf('firstUseView?.dispose()') < ready.indexOf('trustedView?.dispose()'), 'dispose approval before replacing the command')
  assert.ok(ready.indexOf('trustedView?.dispose()') < ready.indexOf('trustedView = createTrustedRaycastView('), 'dispose the old command before its replacement')
})

test('programmatic launcher scrolling is instant when reduced motion is active', () => {
  assert.equal(launcherEffectiveScrollBehavior('smooth', true), 'instant')
  assert.equal(launcherEffectiveScrollBehavior('smooth', false), 'smooth')
})

test('a new query releases the generic file search action without resetting manual selection on refresh', () => {
  const formatter = { id: 'quickFormatter:instantResult', sourceExtension: 'QuickFormatter' }
  const searchFiles = { id: 'file-search:invoke', sourceExtension: 'FileSearch' }
  const items = [formatter, searchFiles]
  assert.equal(launcherSelectedResultId(items, searchFiles.id, true), formatter.id)
  assert.equal(launcherSelectedResultId(items, searchFiles.id, false), searchFiles.id)
  assert.equal(launcherSelectedResultId([searchFiles], searchFiles.id, true), searchFiles.id)
  assert.equal(launcherSelectedResultId([], searchFiles.id, true), '')
  const file = { id: 'file-search:result:1', sourceExtension: 'FileSearch' }
  assert.equal(launcherSelectedResultId([formatter, file], file.id, true), file.id)
})

test('new calculations select their copy result without stealing later keyboard selection', () => {
  const items = [
    { id: 'calculator:instantResult', sourceExtension: 'Calculator' },
    { id: 'file-search:open', sourceExtension: 'FileSearch' },
  ]
  assert.equal(launcherSelectedResultId(items, 'file-search:open', true), 'calculator:instantResult')
  assert.equal(launcherSelectedResultId(items, 'file-search:open', false), 'file-search:open')
  assert.equal(launcherSelectedResultId(items.slice(1), 'calculator:instantResult', true), 'file-search:open')
  assert.equal(launcherSelectedResultId([], 'file-search:open', true), '')
})

test('calculator uses the typed expression and main-owned answer in an accessible card', () => {
  assert.match(launcherSource, /button\.dataset\.testid = 'tocklauncher-calculator-result'/u)
  assert.match(launcherSource, /expression\.textContent = displayedTerm/u)
  assert.match(launcherSource, /const displayName = calculator \? launcherCalculatorDisplayAnswer\(item\.name\) : item\.name/u)
  assert.match(launcherSource, /answer\.textContent = displayName/u)
  assert.match(launcherSource, /selectionName\.textContent = displayName/u)
  assert.match(launcherSource, /launcherCalculatorCaptions\(displayedTerm, item\.name\)/u)
  assert.match(launcherSource, /item\.sourceExtension === 'Calculator'[^\n]*item\.id === 'calculator:instantResult'/u)
  assert.match(launcherSource, /item\.sourceExtension === 'Calculator' \? messages\(\)\.copyAnswer : messages\(\)\.openCommand/u)
  assert.match(launcherSource, /files: 'Files'/u)
  assert.match(launcherSource, /renderGroup\('files', copy\.files, section\.items\.slice\(1\), start \+ 1\)/u)
  assert.match(launcherSource, /providerStatuses\.hidden = calculatorActive\(\) \|\|/u)
  assert.match(launcherSource, /const error = calculatorActive\(\) \? undefined : response\.status\.lastError/u)
  assert.match(mainSource, /fileSearch\.searchInstant\(launcherFileSearchQuery\(searchTerm, calculation\)\)/u)
})

test('root command UI uses one shared Raycast-like visual recipe', () => {
  for (const name of ['surface', 'header', 'search', 'list', 'footer', 'footer-identity', 'menu']) {
    assert.match(launcherHtml, new RegExp(`launcher-command-${name}`, 'u'))
    assert.match(launcherStyles, new RegExp(`@utility launcher-command-${name}`, 'u'))
  }
  for (const name of ['group-title', 'row', 'row-icon', 'footer-action', 'menu', 'menu-item']) {
    assert.match(launcherSource, new RegExp(`launcher-command-${name}`, 'u'))
    assert.match(launcherStyles, new RegExp(`@utility launcher-command-${name}`, 'u'))
  }
})

test('launcher renderer consumes only finite main-owned result sections', () => {
  assert.match(launcherSource, /currentSections = response\.sections\.map\(/u)
  assert.match(launcherSource, /section\.id === 'commands'/u)
  assert.match(launcherSource, /section\.id === 'applications'/u)
  assert.doesNotMatch(launcherSource, /pinnedCount/u)
})

test('launcher sections keep localized accessible headings and keyboard traversal order', () => {
  assert.match(launcherSource, /applications: 'Applications'/u)
  assert.match(launcherSource, /applications: '应用程序'/u)
  assert.match(launcherSource, /const heading = document\.createElement\('h2'\)/u)
  assert.match(launcherSource, /group\.setAttribute\('aria-labelledby', heading\.id\)/u)
  assert.match(launcherSource, /else if \(event\.key === 'Home' \|\| event\.key === 'End'\)/u)
  assert.match(launcherSource, /const item = currentItems\[Number\(event\.key\) - 1\]/u)
})

test('launcher renderer guards hidden tool focus from result shortcuts', () => {
  assert.match(launcherSource, /eventInsideTool && event\.key !== 'Escape'/u)
})

test('launcher menus expose normalized shortcuts and focusable empty history', () => {
  assert.match(launcherSource, /actionAriaShortcut\(action, action === item\.defaultAction\)/u)
  assert.match(launcherSource, /empty\.tabIndex = 0/u)
  assert.match(launcherSource, /historyOpen = false[\s\S]{0,160}historyPanel\.hidden = true/u)
})

test('status row shows only relevant failures and collapses when empty', () => {
  assert.match(launcherSource, /launcherProviderAlerts\(surfaceSettings\.providerStatuses, surfacePlatform\)/u)
  assert.match(launcherSource, /providerStatuses\.hidden = calculatorActive\(\) \|\| providerStatuses\.textContent\.length === 0/u)
})

test('document pointer dismissal preserves tool menu pointer activation', () => {
  assert.match(launcherSource, /const insideToolMenu = target instanceof Element[\s\S]{0,240}target\.closest\('\[role="menu"\], \[aria-haspopup="menu"\]'\) !== null/u)
  assert.match(launcherSource, /if \(activeLocalTool !== undefined && !insideToolMenu\) \{[\s\S]{0,120}tockteam-launcher-close-tool-menu/u)
})

test('action-menu activation closes the history menu', () => {
  assert.match(launcherSource, /const toggleActionMenu = [\s\S]{0,240}historyOpen = false[\s\S]{0,240}actionMenuOpen = true/u)
  assert.match(launcherSource, /historyPanel\.hidden = true[\s\S]{0,120}historyToggle\.setAttribute\('aria-expanded', 'false'\)/u)
})

test('long result and action labels retain an inspection affordance', () => {
  assert.match(launcherSource, /button\.title = calculator \? `\$\{displayedTerm\} = \$\{displayName\}` : displayName/u)
  assert.match(launcherSource, /actionButton\.title = action\.description/u)
})

test('every catalog row has an explicit renderer disposition', () => {
  assert.equal(launcherSettingDisposition('general.browser.useDefaultWebBrowser', 'Windows'), 'platform-disabled')
  assert.equal(launcherSettingDisposition('general.browser.useDefaultWebBrowser', 'macOS'), 'effective')
  for (const platform of ['macOS', 'Windows', 'Linux'] as const) {
    for (const key of ['appearance.searchBarSize', 'general.language', 'window.vibrancy', 'favorites']) {
      assert.ok(['effective', 'platform-disabled', 'status-only', 'internal'].includes(launcherSettingDisposition(key, platform)), `${platform}:${key}`)
    }
  }
})

const _surfaceTypeCheck: LauncherSurfaceSettings | undefined = undefined
void _surfaceTypeCheck
