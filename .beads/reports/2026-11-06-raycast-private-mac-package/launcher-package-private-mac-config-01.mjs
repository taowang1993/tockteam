import assert from 'node:assert/strict'
import { isAbsolute, join, resolve } from 'node:path'

export function privateMacBuildConfig({ app, runtime, electronDist, output, product }) {
  for (const path of [app, runtime, electronDist, output]) {
    assert.ok(typeof path === 'string' && isAbsolute(path) && resolve(path) === path)
    assert.ok(path.startsWith('/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-private-'))
  }
  assert.equal(product.appId, 'ai.deepseek.tockteam-desktop')
  assert.equal(product.productName, 'TockTeam Desktop')
  assert.equal(product.asar, true)
  assert.ok(Array.isArray(product.files) && product.files.every(value => typeof value === 'string'))
  assert.ok(Array.isArray(product.asarUnpack) && product.asarUnpack.every(value => typeof value === 'string'))
  const mac = product.mac
  return {
    extends: null,
    appId: product.appId,
    productName: product.productName,
    asar: true,
    asarUnpack: [...product.asarUnpack],
    directories: { app, output, buildResources: join(app, 'assets') },
    files: [...product.files],
    extraResources: [
      { from: runtime, to: '.', filter: ['dsh-runtime/**/*', 'node-runtime/**/*'] },
      { from: join(app, 'assets/icons/512x512.png'), to: 'tockteam-desktop.png' },
      { from: join(app, 'dist/tockteam.js'), to: 'lib/tockteam/cli.js' },
      { from: join(app, 'dist/release-package.json'), to: 'lib/tockteam/package.json' },
      { from: join(app, 'bin'), to: 'bin', filter: ['tockteam', 'tockteam.cmd'] },
    ],
    electronVersion: '42.3.0',
    electronDist,
    forceCodeSigning: false,
    npmRebuild: false,
    nodeGypRebuild: false,
    buildDependenciesFromSource: false,
    publish: null,
    mac: {
      protocols: mac.protocols,
      category: mac.category,
      target: ['dir'],
      icon: join(app, 'assets/TockTeam-Desktop.icns'),
      identity: null,
      notarize: false,
      darkModeSupport: mac.darkModeSupport,
      minimumSystemVersion: mac.minimumSystemVersion,
      extendInfo: mac.extendInfo,
    },
  }
}
