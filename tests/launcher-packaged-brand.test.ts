import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { finished } from 'node:stream/promises'
import { test } from 'node:test'
import { inspectPackage } from '../scripts/launcher-packaged-smoke.mjs'

type AsarApi = {
  createPackageWithOptions(source: string, destination: string, options: { unpackDir: string }): Promise<NodeJS.WritableStream>
}

const root = join(import.meta.dirname, '..')
const rootRequire = createRequire(import.meta.url)
const builderRequire = createRequire(rootRequire.resolve('electron-builder'))
const asar = builderRequire('@electron/asar') as AsarApi
const contract = JSON.parse(await readFile(join(root, 'scripts/ueli/desktop-release-contract.json'), 'utf8')) as {
  identity: { appId: string; packageName: string; productName: string; desktopName: string }
  foundation: { launcherAssets: readonly { path: string; sha256: string }[] }
  resources: { builderFiles: readonly string[] }
}
const sourceManifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as Record<string, unknown> & {
  version: string
}

const unpackedRuntimeDirs = [
  'trusted-raycast',
  'trusted-raycast-kaomoji',
  'trusted-raycast-can-i-use',
  'user-raycast',
] as const
const unpackedRuntimeFiles = ['artifact.tar', 'build.json', 'child.mjs', 'resolution.mjs'] as const

type PackagedFixture = Readonly<{ outputDir: string; executable: string }>
type PackageMutation = (assetDirectory: string, sourceDir: string) => Promise<void>
type StaticInspection = Readonly<{
  assetCount: number
  node: Readonly<{ executed: boolean; version?: string; architecture?: string }>
}>

async function withPackagedFixture<T>(mutatePackage: PackageMutation | undefined, inspect: (fixture: PackagedFixture) => Promise<T>): Promise<T> {
  const temporaryRoot = await mkdtemp(join(tmpdir(), 'tockteam-packaged-brand-'))

  try {
    // The outer folder can itself look like an app. Inspect the bundle containing the ASAR.
    const outputDir = join(temporaryRoot, 'output.app')
    const appPath = join(outputDir, 'TockTeam Desktop.app')
    const contents = join(appPath, 'Contents')
    const resources = join(contents, 'Resources')
    const executable = join(contents, 'MacOS', 'tockteam-desktop')
    const sourceDir = join(temporaryRoot, 'asar-source')
    const asarPath = join(resources, 'app.asar')

    await mkdir(join(contents, 'MacOS'), { recursive: true })
    await mkdir(sourceDir, { recursive: true })
    await writeFile(executable, 'inert test fixture; never execute\n', { mode: 0o600 })
    await writeFile(
      join(contents, 'Info.plist'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<plist><dict><key>CFBundleIdentifier</key><string>${contract.identity.appId}</string><key>CFBundleName</key><string>${contract.identity.productName}</string></dict></plist>\n`,
    )

    for (const path of contract.resources.builderFiles) {
      if (path === 'dist/launcher-assets/**') {
        await cp(join(root, 'dist/launcher-assets'), join(sourceDir, 'dist/launcher-assets'), { recursive: true })
        continue
      }
      if (path.endsWith('/**')) {
        const directory = path.slice(0, -3)
        const name = directory.split('/').at(-1)
        if (name !== undefined && unpackedRuntimeDirs.includes(name as (typeof unpackedRuntimeDirs)[number])) {
          for (const file of unpackedRuntimeFiles) {
            const destination = join(sourceDir, directory, file)
            await mkdir(dirname(destination), { recursive: true })
            await writeFile(destination, `inert ${name} ${file}\n`)
          }
        }
        continue
      }
      const destination = join(sourceDir, path)
      await mkdir(dirname(destination), { recursive: true })
      if (path === 'LICENSE' || path === 'THIRD_PARTY_NOTICES.md') {
        await cp(join(root, path), destination)
      } else if (path === 'package.json') {
        const manifest = { ...sourceManifest }
        delete manifest.build
        delete manifest.devDependencies
        delete manifest.peerDependencies
        manifest.packageManager = 'pnpm@11.21.0'
        await writeFile(destination, `${JSON.stringify(manifest, null, 2)}\n`)
      } else {
        await writeFile(destination, `inert packaged fixture: ${path}\n`)
      }
    }

    const assetDirectory = join(sourceDir, 'dist/launcher-assets')
    const launcherAssetCount = (await readdir(assetDirectory)).length
    assert.equal(launcherAssetCount, 66, 'fixture must contain the 65 contract assets and first-party brand asset')
    await mutatePackage?.(assetDirectory, sourceDir)

    await mkdir(join(resources, 'dsh-runtime'), { recursive: true })
    await mkdir(join(resources, 'node-runtime', 'bin'), { recursive: true })
    await writeFile(join(resources, 'node-runtime', 'bin', 'node'), 'inert text node-runtime fixture; never execute\n', { mode: 0o600 })
    await mkdir(join(resources, 'lib', 'tockteam'), { recursive: true })
    await writeFile(join(resources, 'tockteam-desktop.png'), 'inert resource fixture\n')
    await writeFile(join(resources, 'lib', 'tockteam', 'cli.js'), 'inert CLI resource fixture\n')
    await writeFile(join(resources, 'lib', 'tockteam', 'package.json'), '{"name":"fixture"}\n')
    await mkdir(join(resources, 'bin'), { recursive: true })
    await writeFile(join(resources, 'bin', 'tockteam'), 'inert launcher resource fixture\n')
    await writeFile(join(resources, 'bin', 'tockteam.cmd'), 'inert launcher resource fixture\n')

    const archiveStream = await asar.createPackageWithOptions(
      sourceDir,
      asarPath,
      { unpackDir: 'dist/{trusted-raycast,trusted-raycast-kaomoji,trusted-raycast-can-i-use,user-raycast}' },
    )
    await finished(archiveStream)

    return await inspect({ outputDir, executable })
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true })
  }
}

async function inspectFixture({ outputDir, executable }: PackagedFixture): Promise<StaticInspection> {
  const options = { executable, staticOnly: true } as const
  return await inspectPackage(outputDir, { key: 'mac' }, options) as StaticInspection
}

test('the optional Main pin checks the packaged program before a visual run', async () => {
  await withPackagedFixture(undefined, async ({ outputDir, executable }) => {
    const review = (reviewedMainSha256: string) => inspectPackage(outputDir, { key: 'mac' }, {
      executable, staticOnly: true, reviewedMainSha256,
    })
    await assert.rejects(review('0'.repeat(64)), /Unreviewed Main effect guards/)
    await review(createHash('sha256').update('inert packaged fixture: dist/main.js\n').digest('hex'))
  })
})

test('packaged Mac verifier accepts all first-party launcher assets without executing bundled Node', async () => {
  await withPackagedFixture(undefined, async fixture => {
    const evidence = await inspectFixture(fixture)

    assert.equal(evidence.assetCount, 66)
    assert.equal(evidence.node.executed, false)
    assert.equal(Object.hasOwn(evidence.node, 'version'), false)
    assert.equal(Object.hasOwn(evidence.node, 'architecture'), false)
  })
})

test('packaged verifier rejects missing Google Translate credit even when all launcher notices remain', async () => {
  await withPackagedFixture(async (_assetDirectory, sourceDir) => {
    const path = join(sourceDir, 'THIRD_PARTY_NOTICES.md')
    const notices = await readFile(path, 'utf8')
    const missingCredit = notices.replace('Copyright (c) 2020 TRACTION\n', '')
    assert.notEqual(missingCredit, notices)
    await writeFile(path, missingCredit)
  }, async fixture => {
    await assert.rejects(inspectFixture(fixture), /ASAR third-party notices differ from source/u)
  })
})

const logoPath = 'tockteam-logo.svg'

const invalidAssetCases: ReadonlyArray<Readonly<{
  name: string
  mutate: PackageMutation
  expectedFailure: RegExp
}>> = [
  {
    name: 'an unknown extra launcher asset',
    mutate: async assetDirectory => await writeFile(join(assetDirectory, 'unknown-brand.svg'), '<svg/>\n'),
    expectedFailure: /ASAR launcher asset count drifted/u,
  },
  {
    name: 'a missing first-party brand logo',
    mutate: async assetDirectory => await rm(join(assetDirectory, logoPath)),
    expectedFailure: /ASAR launcher asset count drifted/u,
  },
  {
    name: 'a renamed first-party brand logo with the same asset count',
    mutate: async assetDirectory => await rename(join(assetDirectory, logoPath), join(assetDirectory, 'tockteam-mark.svg')),
    expectedFailure: /ASAR launcher asset inventory drifted/u,
  },
  {
    name: 'changed first-party brand logo bytes',
    mutate: async assetDirectory => await writeFile(join(assetDirectory, logoPath), '<svg><title>changed</title></svg>\n'),
    expectedFailure: /ASAR owned launcher asset hash drifted: dist\/launcher-assets\/tockteam-logo\.svg/u,
  },
  {
    name: 'changed bytes for a pinned launcher reference asset',
    mutate: async assetDirectory => {
      const asset = contract.foundation.launcherAssets[0]
      assert.ok(asset, 'fixture requires a pinned launcher reference asset')
      const relativeAssetPath = asset.path.slice('dist/launcher-assets/'.length)
      await writeFile(join(assetDirectory, relativeAssetPath), 'changed pinned reference asset bytes\n')
    },
    expectedFailure: /ASAR launcher asset hash drifted:/u,
  },
]

for (const { name, mutate, expectedFailure } of invalidAssetCases) {
  test(`packaged Mac verifier rejects ${name}`, async () => {
    await withPackagedFixture(mutate, async fixture => {
      await assert.rejects(inspectFixture(fixture), expectedFailure)
    })
  })
}
