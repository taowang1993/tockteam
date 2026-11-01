import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { buildSync, stop } from 'esbuild'

after(() => stop())

test('settings-key-only bundle retains only setting constants', (t) => {
  const repository = fileURLToPath(new URL('../', import.meta.url))
  const result = buildSync({
    absWorkingDir: repository,
    bundle: true,
    format: 'iife',
    globalName: 'SettingsKeys',
    metafile: true,
    platform: 'node',
    target: 'node24',
    write: false,
    stdin: {
      contents: [
        "import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from './src/launcher-command-shortcuts.ts'",
        "import { LAUNCHER_EXTENSION_APPEARANCES_SETTING } from './src/launcher-extension-appearances.ts'",
        'export { LAUNCHER_COMMAND_SHORTCUT_SETTING, LAUNCHER_EXTENSION_APPEARANCES_SETTING }',
      ].join('\n'),
      resolveDir: repository,
      sourcefile: 'settings-keys-entry.ts',
      loader: 'ts',
    },
  })

  const outputText = result.outputFiles[0]?.text
  assert.equal(typeof outputText, 'string')
  const outputKeys = Object.keys(result.metafile.outputs)
  assert.equal(outputKeys.length, 1)
  const output = result.metafile.outputs[outputKeys[0]!]
  const inputs = output?.inputs ?? {}
  const expectedInputs = ['src/launcher-command-shortcuts.ts', 'src/launcher-extension-appearances.ts']
  assert.equal(typeof output?.entryPoint, 'string')
  assert.ok(Object.hasOwn(inputs, output!.entryPoint!))
  assert.deepEqual(Object.keys(inputs).filter(name => name !== output!.entryPoint).sort(), expectedInputs)
  const shortcutBytes = inputs[expectedInputs[0]!]?.bytesInOutput
  const appearanceBytes = inputs[expectedInputs[1]!]?.bytesInOutput
  assert.equal(typeof shortcutBytes, 'number')
  assert.equal(typeof appearanceBytes, 'number')
  assert.ok(outputText)

  const context: Record<string, unknown> = {}
  runInNewContext(outputText, context, { timeout: 1000 })
  const settings = context.SettingsKeys as Record<string, unknown>
  assert.equal(settings.LAUNCHER_COMMAND_SHORTCUT_SETTING, 'searchEngine.commandShortcuts')
  assert.equal(settings.LAUNCHER_EXTENSION_APPEARANCES_SETTING, 'searchEngine.extensionAppearances')
  t.diagnostic(`bundle=${Buffer.byteLength(outputText)}B shortcut-module=${shortcutBytes}B appearance-module=${appearanceBytes}B`)
  assert.ok(shortcutBytes! <= 128)
  assert.ok(appearanceBytes! <= 128)
})
