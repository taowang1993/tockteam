import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

// These exercise the exact, digest-checked arm64 Mac binary. Other Cache
// contract and runtime tests still run on both macOS architectures and Linux.
const packagedCache = new Set([
  'user-raycast-cache-admission',
  'user-raycast-cache-publication',
  'user-raycast-durable-cache',
])

// The packaged proof CLI requires Darwin, including when testing rejected modes.
// The installed inspector checks the listener with macOS /usr/sbin/lsof.
const macOnly = new Set([
  'raycast-collection-choices-proof', 'raycast-collection-empty-view-proof',
  'raycast-confirmation-cancel-proof', 'raycast-confirmation-primary-proof',
  'raycast-grid-color-svg-proof', 'raycast-native-owner-proof', 'raycast-native-quit-proof',
  'raycast-owned-application-open-runtime', 'raycast-owned-application-open-installation',
  'raycast-owned-external-effects-proof', 'raycast-owned-workbench-effects-proof',
  // These require the canonical /private/tmp proof directory or the native Mac menu.
  'raycast-owned-preference-picker-preparation', 'raycast-preference-picker-prelaunch',
  'raycast-preference-picker-stage-lifecycle', 'user-raycast-main-display-proof',
  'user-raycast-native-interaction-proof',
  'tocktutor-installed-proof', 'user-raycast-application-open',
])

// Runtime smoke builds and stages the pinned DSH theme before running these checks.
const stagedRuntime = new Set([
  'tocktutor-graph-validation-contrast', 'user-raycast-detail-proof', 'user-raycast-detail-markdown-proof',
])

// These use POSIX file modes, no-follow directories, process groups or Unix
// paths in a Mac-specific launch contract. Keep Windows tests for native
// launcher behavior and the portable parts of the extension API.
const posixOnly = new Set([
  'desktop-package-notices', 'keyboard-session-launch-contract',
  'launcher-command-removal-display', 'launcher-command-shortcut-intents',
  'launcher-command-shortcut-roundtrip', 'launcher-command-shortcut-settings-lifecycle', 'launcher-command-transport',
  'launcher-extension-recovery-publication', 'launcher-fallback-persistence',
  'launcher-owned-application-open-proof-mode', 'launcher-owned-clipboard-proof-mode',
  'launcher-packaged-smoke.preference-pickers',
  'tocktutor-capture-artifact', 'tocktutor-graph-capture-handoff',
  'tocktutor-graph-prepare-copy', 'tocktutor-graph-runtime-copy',
  'tocktutor-main-display-proof', 'tocktutor-native-flow-proof',
  'trusted-raycast-kaomoji-runtime', 'trusted-raycast-paste-compat',
  'user-raycast-build-ipc', 'user-raycast-clipboard-write-api', 'user-raycast-paste-api',
  'user-raycast-detail-api', 'user-raycast-menu-api', 'user-raycast-file-icon-channel',
])

function supportsWindows(name) {
  if (posixOnly.has(name)) return false
  if (name.startsWith('user-raycast-')) {
    // User extension installation and child supervision require POSIX.
    return /-(?:api|channel|contract|document|ipc|preload|renderer|view)$/u.test(name)
      || /^user-raycast-svg(?:-(?:color|declarations|font-values|geometry|model|path|prolog|style|values))?$/u.test(name)
      || /^user-raycast-(?:calendar|date-expression|date-suggestions|menu-action-keys|menu-projection|finder-selection-reader)$/u.test(name)
      || name === 'user-raycast-selected-text' || name === 'user-raycast-selected-text-lease'
      || name === 'user-raycast-window-launcher' || name === 'user-raycast-hud-launcher'
  }
  if (name.startsWith('raycast-')) {
    // Signed app proof scenarios use private Mac installation and profile roots.
    return /^raycast-(?:compatibility-matrix|action-panel-image-visibility|proof-waits|system-url-delivery-mode|icon-editor-proof-interactions|native-(?:svg-)?artwork-(?:fixtures|pixels))$/u.test(name)
  }
  return true
}

export function rootTestFiles(platform, arch) {
  return readdirSync(new URL('../tests/', import.meta.url)).filter(file => {
    if (!file.endsWith('.test.ts')) return false
    const name = file.slice(0, -'.test.ts'.length)
    if (stagedRuntime.has(name)) return false
    if (packagedCache.has(name)) return platform === 'darwin' && arch === 'arm64'
    if (macOnly.has(name)) return platform === 'darwin'
    return platform !== 'win32' || supportsWindows(name)
  }).sort()
}

export function rootTestBatches(platform, arch, { coverage = false } = {}) {
  const files = rootTestFiles(platform, arch)
  if (platform !== 'darwin') return [{ concurrency: 4, files }]
  // Three concurrent suites can starve process-group checks on Intel Mac runners.
  const concurrency = arch === 'x64' ? 2 : 3
  // Node truncates the LCOV destination each time a test process starts.
  if (coverage) return [{ concurrency, files }]
  // Keep unrelated compilers off the CPU during the real CPU-limit probe
  // and the single-commit SQLite interruption. The menu bridge also builds
  // both Mac architectures under a single compiler deadline. Measure the
  // full roster fixture without competing for disk and CPU with other tests.
  // Chained handoffs start up to eleven fresh command processes in sequence.
  const isolated = new Set([
    // The historical worker and pnpm probes have short process deadlines.
    'historical-runner.test.ts',
    'user-raycast-clipboard-write-native.test.ts',
    'user-raycast-command-owner-runtime.test.ts',
    'user-raycast-cross-command.test.ts',
    'user-raycast-durable-cache.test.ts',
    // The file picker compiles a universal native bridge.
    'user-raycast-file-picker-mac.test.ts',
    // Each cold form restart checks that the previous process group retired.
    'user-raycast-form-persistence.test.ts',
    'user-raycast-menu-build.test.ts',
    // Idle retirement checks a real process group before reopening the menu.
    'user-raycast-menu-idle-main.test.ts',
    'user-raycast-roster-benchmark.test.ts',
    // Window close waits for a real child and its process group to exit.
    'user-raycast-window-proof.test.ts',
  ])
  return [
    { concurrency: 1, files: files.filter(file => isolated.has(file)) },
    { concurrency, files: files.filter(file => !isolated.has(file)) },
  ]
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const coverage = args.includes('--experimental-test-coverage')
  for (const { concurrency, files } of rootTestBatches(process.platform, process.arch, { coverage })) {
    if (!files.length) throw Error('No root tests found')
    console.log('Root test files:', files.length, process.platform, process.arch, 'concurrency', concurrency)
    const child = spawnSync(process.execPath, [
      '--test', '--test-concurrency=' + concurrency, ...args, ...files.map(file => join('tests', file)),
    ], { stdio: 'inherit' })
    if (child.error) throw child.error
    if (child.signal) throw Error('Root test process interrupted by ' + child.signal)
    if (child.status !== 0) process.exitCode = child.status ?? 1
  }
}
