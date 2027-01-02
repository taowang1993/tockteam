import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { buildTrustedRaycast } from './trusted-raycast-build.mjs'
import { buildUserRaycast } from './user-raycast-build.mjs'
import { buildUserRaycastApplications } from './user-raycast-applications-build.mjs'
import { buildUserRaycastMacMenu } from './user-raycast-menu-build.mjs'
import { buildUserRaycastMacClipboard } from './user-raycast-clipboard-build.mjs'
import { buildUserRaycastMacFileDialog } from './user-raycast-file-dialog-build.mjs'
import {
  LAUNCHER_LOCAL_EXTENSION_ASSET_HASHES,
  LAUNCHER_LOCAL_EXTENSION_IMAGE_KEYS,
} from '../src/launcher-local-extension-assets.ts'
import { LAUNCHER_DISCOVERY_ASSETS } from '../src/launcher-discovery-assets.ts'
import { LAUNCHER_FILE_SEARCH_ASSETS } from '../src/launcher-file-search-assets.ts'
import { LAUNCHER_NETWORK_ASSETS } from '../src/launcher-network-assets.ts'
import { LAUNCHER_OS_ASSETS } from '../src/launcher-os-assets.ts'
import { LAUNCHER_TERMINAL_ASSETS } from '../src/launcher-terminal-assets.ts'
import { LAUNCHER_WORKFLOW_ASSETS } from '../src/launcher-workflow-assets.ts'
import { resolveProductVersion } from '../src/version.ts'
import { adaptBetterSidebarFs, adaptBetterSidebarGit, adaptBetterSidebarHost } from './better-sidebar-upstream-adapter.mjs'
import { buildTailwindCss } from './tailwind.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const productVersion = resolveProductVersion(root)
const versionDefine = {
  __TOCKTEAM_BUILD_VERSION__: JSON.stringify(productVersion),
}
rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
const tailwindCss = await buildTailwindCss(root)
const splashTailwindCss = await buildTailwindCss(root, [{
  base: root,
  negated: false,
  pattern: 'src/splash.html',
}])
const launcherTailwindCss = await buildTailwindCss(root, [
  {
    base: root,
    negated: false,
    pattern: 'src/launcher.html',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-local-tools.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/trusted-raycast-renderer.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/trusted-raycast-trust-view.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/user-raycast-renderer.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/user-raycast-toast-renderer.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-command-inputs.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-arguments.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/user-raycast-detail-markdown.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/user-raycast-calendar-renderer.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-preferences.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-refresh-settings.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-command-aliases.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-command-shortcuts.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-extension-appearance.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-build-storage.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-command-visibility.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-extension-visibility.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-launcher-visibility.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-saved-text-actions.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/user-raycast-date-renderer.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-action-panel.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/user-raycast-action-panel.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-user-raycast-fields.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-file-search-tool.ts',
  },
  {
    base: root,
    negated: false,
    pattern: 'src/launcher-network-extension-tool.ts',
  },
])
const tailwindDefine = {
  ...versionDefine,
  __TOCKTEAM_TAILWIND_CSS__: JSON.stringify(tailwindCss),
}

await buildTrustedRaycast(dist, join(root, 'plugins', 'trusted-raycast', 'vendor', 'google-translate.tar'), 'google-translate')
await buildTrustedRaycast(dist, join(root, 'plugins', 'trusted-raycast', 'vendor', 'kaomoji-search.tar'), 'kaomoji-search')
await buildTrustedRaycast(dist, join(root, 'plugins', 'trusted-raycast', 'vendor', 'can-i-use.tar'), 'can-i-use')
await buildUserRaycast(join(dist, 'user-raycast'))
await buildUserRaycastApplications(join(dist, 'user-raycast'))
await buildUserRaycastMacMenu(join(dist, 'user-raycast'))
await buildUserRaycastMacClipboard(join(dist, 'user-raycast'))
await buildUserRaycastMacFileDialog(join(dist, 'user-raycast'))

const pluginPackages = [
  { directory: 'trusted-raycast', hostOnly: true },
  { directory: 'better-sidebar-runtime', hostOnly: true },
  { directory: 'tui', hostOnly: true },
  { directory: 'skins', id: '@tockteam/skins' },
  { directory: 'sidebar', id: '@tockteam/sidebar' },
  { directory: 'panel-controls', id: '@tockteam/panel-controls' },
  { directory: 'pinned-summary', id: '@tockteam/pinned-summary' },
  { directory: 'save-as-image', id: '@tockteam/save-as-image' },
  { directory: 'plugin-marketplace', id: '@tockteam/plugin-marketplace' },
]

const shared = {
  bundle: true,
  define: versionDefine,
  logLevel: 'info',
  sourcemap: true,
  target: 'node24',
}

const builds = [
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'main.ts')],
    outfile: join(dist, 'main.js'),
    platform: 'node',
    format: 'esm',
    external: ['electron'],
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'preload.ts')],
    outfile: join(dist, 'preload.cjs'),
    platform: 'node',
    format: 'cjs',
    external: ['electron'],
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'launcher-preload.ts')],
    outfile: join(dist, 'launcher-preload.cjs'),
    platform: 'node',
    format: 'cjs',
    external: ['electron'],
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'user-raycast-alert-preload.ts')],
    outfile: join(dist, 'user-raycast-alert-preload.cjs'),
    platform: 'node',
    format: 'cjs',
    external: ['electron'],
  }),
  build({
    bundle: true,
    entryPoints: [join(root, 'src', 'launcher.ts')],
    outfile: join(dist, 'launcher.js'),
    platform: 'browser',
    format: 'esm',
    target: 'es2022',
    sourcemap: true,
    logLevel: 'info',
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'plugin.ts')],
    outfile: join(dist, 'plugin.js'),
    platform: 'node',
    format: 'esm',
    external: ['tockbot-note-runtime'],
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'client-contract.ts')],
    outfile: join(dist, 'client-api.js'),
    platform: 'node',
    format: 'esm',
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'host-contract.ts')],
    outfile: join(dist, 'host.js'),
    platform: 'node',
    format: 'esm',
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'web-entry.ts')],
    outfile: join(dist, 'web.js'),
    platform: 'node',
    format: 'esm',
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'src', 'cli.ts')],
    outfile: join(dist, 'tockteam.js'),
    platform: 'node',
    format: 'esm',
  }),
  build({
    ...shared,
    entryPoints: [join(root, 'web', 'src', 'index.ts')],
    outfile: join(dist, 'web', 'index.js'),
    platform: 'node',
    format: 'esm',
  }),
  build({
    bundle: true,
    define: versionDefine,
    entryPoints: [join(root, 'web', 'src', 'client.ts')],
    outfile: join(dist, 'web', 'client.js'),
    platform: 'browser',
    format: 'cjs',
    target: 'es2022',
    sourcemap: true,
    logLevel: 'info',
    banner: {
      js: 'window.__ModuleLoader__.load({ id: "@tockteam/web", factory: (require) => { var module = { exports: {} }; var exports = module.exports;',
    },
    footer: { js: 'return module.exports; } });' },
  }),
  build({
    bundle: true,
    define: versionDefine,
    entryPoints: [join(root, 'src', 'client.ts')],
    outfile: join(dist, 'client.js'),
    platform: 'browser',
    format: 'cjs',
    target: 'es2022',
    sourcemap: true,
    logLevel: 'info',
    external: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
    banner: {
      js: 'window.__ModuleLoader__.load({ id: "@tockteam/desktop", factory: (require) => { var module = { exports: {} }; var exports = module.exports;',
    },
    footer: { js: 'return module.exports; } });' },
  }),
]

for (const [entry, name] of [['trusted-raycast-contract', 'contract'], ['trusted-raycast-manager', 'runtime'], ['trusted-raycast-renderer', 'renderer']]) {
  builds.push(build({ ...shared, entryPoints: [join(root, 'src', `${entry}.ts`)], outfile: join(dist, 'plugins/trusted-raycast', `${name}.js`), platform: name === 'renderer' ? 'browser' : 'node', format: 'esm' }))
}

for (const plugin of pluginPackages) {
  const source = join(root, 'plugins', plugin.directory, 'src')
  const output = join(dist, 'plugins', plugin.directory)
  const hostEntry = plugin.directory === 'better-sidebar-runtime'
    ? join(root, 'upstream', 'DSH-better-sidebar', 'src', 'index.ts')
    : join(source, 'index.ts')
  builds.push(build({
    ...shared,
    entryPoints: [hostEntry],
    outfile: join(output, 'index.js'),
    platform: 'node',
    format: 'esm',
    plugins: plugin.directory === 'better-sidebar-runtime'
      ? [{
          name: 'tockteam-better-sidebar-adapter',
          setup(esbuild) {
            const fsEntry = join(dirname(hostEntry), 'fs-tree.ts')
            esbuild.onLoad({ filter: /fs-tree\.ts$/ }, args => args.path === fsEntry
              ? {
                  contents: adaptBetterSidebarFs(readFileSync(fsEntry, 'utf8')),
                  loader: 'ts',
                  resolveDir: dirname(fsEntry),
                  watchFiles: [fsEntry],
                }
              : null)
            const gitEntry = join(dirname(hostEntry), 'git.ts')
            esbuild.onLoad({ filter: /git\.ts$/ }, args => args.path === gitEntry
              ? {
                  contents: adaptBetterSidebarGit(readFileSync(gitEntry, 'utf8')),
                  loader: 'ts',
                  resolveDir: dirname(gitEntry),
                  watchFiles: [gitEntry],
                }
              : null)
            esbuild.onLoad({ filter: /index\.ts$/ }, args => args.path === hostEntry
              ? {
                  contents: adaptBetterSidebarHost(readFileSync(hostEntry, 'utf8')),
                  loader: 'ts',
                  resolveDir: dirname(hostEntry),
                  watchFiles: [hostEntry],
                }
              : null)
          },
        }]
      : [],
    external: plugin.directory === 'better-sidebar-runtime'
      ? ['@deepseek-ai/*', 'cordis', 'node-pty', 'schemastery', 'ws']
      : [],
  }))
  if (plugin.hostOnly !== true) {
    builds.push(build({
      bundle: true,
      define: plugin.directory === 'skins' ? tailwindDefine : versionDefine,
      entryPoints: [join(source, 'client.ts')],
      outfile: join(output, 'client.js'),
      platform: 'browser',
      format: 'cjs',
      target: 'es2022',
      sourcemap: true,
      logLevel: 'info',
      loader: { '.css': 'text' },
      external: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        ...(['skins', 'sidebar'].includes(plugin.directory)
          ? ['@deepseek-ai/dsh-client-store']
          : []),
      ],
      banner: {
        js: `window.__ModuleLoader__.load({ id: "${plugin.id}", factory: (require) => { var module = { exports: {} }; var exports = module.exports;`,
      },
      footer: { js: 'return module.exports; } });' },
    }))
  }
}

await Promise.all(builds)
writeFileSync(join(dist, 'launcher.css'), launcherTailwindCss)
copyFileSync(join(root, 'src', 'launcher.html'), join(dist, 'launcher.html'))
mkdirSync(join(dist, 'launcher-assets'), { recursive: true })
copyFileSync(join(root, 'assets', 'tockteam-logo.svg'), join(dist, 'launcher-assets', 'tockteam-logo.svg'))
for (const [extensionId, imageKey] of Object.entries(LAUNCHER_LOCAL_EXTENSION_IMAGE_KEYS)) {
  const asset = `${imageKey}.png`
  const source = join(root, 'assets', 'launcher', 'Extensions', extensionId, asset)
  const digest = createHash('sha256').update(readFileSync(source)).digest('hex')
  if (digest !== LAUNCHER_LOCAL_EXTENSION_ASSET_HASHES[extensionId]) {
    throw new Error(`TockLauncher local asset drifted: ${extensionId}`)
  }
  copyFileSync(source, join(dist, 'launcher-assets', asset))
}
for (const asset of LAUNCHER_DISCOVERY_ASSETS) {
  const source = join(root, asset.source)
  const digest = createHash('sha256').update(readFileSync(source)).digest('hex')
  if (digest !== asset.hash) throw new Error(`TockLauncher discovery asset drifted: ${asset.key}`)
  copyFileSync(source, join(dist, 'launcher-assets', asset.fileName))
}
for (const asset of LAUNCHER_FILE_SEARCH_ASSETS) {
  const source = join(root, asset.source)
  const digest = createHash('sha256').update(readFileSync(source)).digest('hex')
  if (digest !== asset.hash) throw new Error(`TockLauncher file-search asset drifted: ${asset.key}`)
  copyFileSync(source, join(dist, 'launcher-assets', asset.fileName))
}
for (const asset of LAUNCHER_NETWORK_ASSETS) {
  const source = join(root, asset.source)
  const digest = createHash('sha256').update(readFileSync(source)).digest('hex')
  if (digest !== asset.hash) throw new Error(`TockLauncher network asset drifted: ${asset.key}`)
  copyFileSync(source, join(dist, 'launcher-assets', asset.fileName))
}
for (const asset of LAUNCHER_OS_ASSETS) {
  const source = join(root, asset.source)
  const digest = createHash('sha256').update(readFileSync(source)).digest('hex')
  if (digest !== asset.hash) throw new Error(`TockLauncher OS asset drifted: ${asset.key}`)
  copyFileSync(source, join(dist, 'launcher-assets', asset.fileName))
}
for (const asset of LAUNCHER_TERMINAL_ASSETS) {
  const source = join(root, asset.source)
  const digest = createHash('sha256').update(readFileSync(source)).digest('hex')
  if (digest !== asset.hash) throw new Error(`TockLauncher terminal asset drifted: ${asset.key}`)
  copyFileSync(source, join(dist, 'launcher-assets', asset.fileName))
}
for (const asset of LAUNCHER_WORKFLOW_ASSETS) {
  const source = join(root, asset.source)
  const digest = createHash('sha256').update(readFileSync(source)).digest('hex')
  if (digest !== asset.hash) throw new Error(`TockLauncher Workflow asset drifted: ${asset.key}`)
  copyFileSync(source, join(dist, 'launcher-assets', asset.fileName))
}

const declarationRoot = mkdtempSync(join(tmpdir(), 'tockteam-host-declarations-'))
try {
  execFileSync(process.execPath, [
    join(root, 'node_modules', 'typescript', 'bin', 'tsc'),
    '--ignoreConfig',
    '--target', 'ES2024',
    '--module', 'NodeNext',
    '--moduleResolution', 'NodeNext',
    '--strict',
    '--skipLibCheck',
    '--types', 'node',
    '--declaration',
    '--emitDeclarationOnly',
    '--outDir', declarationRoot,
    join(root, 'src', 'host-contract.ts'),
  ], { cwd: root, stdio: 'inherit' })
  copyFileSync(join(declarationRoot, 'host-contract.d.ts'), join(root, 'host.d.ts'))
} finally {
  rmSync(declarationRoot, { recursive: true, force: true })
}

const splashMarker = '/* __TOCKTEAM_TAILWIND_CSS__ */'
const splashSource = readFileSync(join(root, 'src', 'splash.html'), 'utf8')
if (!splashSource.includes(splashMarker)) {
  throw new Error('src/splash.html is missing its Tailwind CSS marker')
}
writeFileSync(
  join(dist, 'splash.html'),
  splashSource.replace(splashMarker, splashTailwindCss),
)
copyFileSync(join(root, 'cordis.patch.yml'), join(dist, 'cordis.patch.yml'))
const releaseManifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
releaseManifest.version = productVersion
// Runtime/vault pins are app-staging inputs, not dependencies of an
// independently installable release package.
delete releaseManifest.dependencies
delete releaseManifest.devDependencies
delete releaseManifest.peerDependencies
writeFileSync(
  join(dist, 'release-package.json'),
  `${JSON.stringify(releaseManifest, undefined, 2)}\n`,
)
mkdirSync(join(dist, 'web'), { recursive: true })
copyFileSync(join(root, 'web', 'cordis.patch.yml'), join(dist, 'web', 'cordis.patch.yml'))
mkdirSync(join(dist, 'plugins', 'tui'), { recursive: true })
copyFileSync(
  join(root, 'plugins', 'tui', 'cordis.patch.yml'),
  join(dist, 'plugins', 'tui', 'cordis.patch.yml'),
)
