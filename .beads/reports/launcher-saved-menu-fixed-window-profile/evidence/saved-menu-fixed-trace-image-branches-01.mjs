import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const decoder = new URL('./saved-menu-fixed-trace-decode-01.mjs', import.meta.url)
const mapper = new URL('./saved-menu-fixed-trace-windows-01.mjs', import.meta.url)
const bytes = readFileSync(decoder)
assert.equal(createHash('sha256').update(bytes).digest('hex'), '918901cd1b9e3b4ccfb14533121eae8b74d470895d9a428a3f1990c12a3a20f6')
assert.equal(createHash('sha256').update(readFileSync(mapper)).digest('hex'), 'ef0d22a1e4020aaf6edfe920471cb2eb22b530e13220db75c754b491e8dfc523')
let source = bytes.toString()
function replace(before, after) {
  assert.equal(source.split(before).length, 2)
  source = source.replace(before, () => after)
}
replace("'./saved-menu-fixed-trace-windows-01.mjs'", JSON.stringify(mapper.href))
replace('createRequire(import.meta.url)', 'createRequire(' + JSON.stringify(fileURLToPath(decoder)) + ')')
replace('  namedV8GarbageCollection: ', `  imageRepresentation: ({name,binaryName}) => binaryName === 'AppKit' && name === '-[NSImageRep CGImageForProposedRect:context:hints:]',
  statusButtonImageDraw: ({name,binaryName}) => binaryName === 'AppKit' && name === '-[NSButtonAppearanceBasedVisualProvider drawImage:withFrame:inView:]',
  coreUIImageEffects: ({name,binaryName}) => binaryName === 'AppKit' && name === 'NSCoreUIImageEffectsDrawImage',
  coreUITextAndSymbols: ({name,binaryName}) => (binaryName === 'CoreUI' && /\\b(?:CUI.*Glyph|CUINamedVectorGlyph)/u.test(name))
    || (binaryName === 'UIFoundation' && /Typesetter|CoreText/u.test(name)),
  namedV8GarbageCollection: `)
replace("const derived = ['statusItemAndCommit',", "const derived = ['statusItemImageRepresentation','statusItemCoreUITextAndSymbols','statusItemAndCommit',")
replace('    present.statusItemAndCommit = ', `    present.statusItemImageRepresentation = appKitStatusItem && present.imageRepresentation
    present.statusItemCoreUITextAndSymbols = appKitStatusItem && present.coreUITextAndSymbols
    present.statusItemAndCommit = `)
const outputAt = source.indexOf('console.log(JSON.stringify({')
assert.ok(outputAt > 0)
source = source.slice(0, outputAt) + `
const selected = fastStall ?? control[0]
assert.ok(selected?.largestLater)
const names = ['appKitStatusItem','drawStatusButton','imageRepresentation','statusButtonImageDraw','coreUIImageEffects',
  'coreUITextAndSymbols','statusItemImageRepresentation','statusItemCoreUITextAndSymbols']
const extract = interval => ({beginNs:interval.beginNs,endNs:interval.endNs,wallMs:interval.wallMs,runningSamples:interval.runningSamples,
  groups:Object.fromEntries(names.map(name=>[name,interval.groups[name]]))})
console.log(JSON.stringify({schema:'saved-menu-fixed-image-branch-counts/v1',target:{pid:expectedPid,tid:mainTid},pass:selected.pass,
  parser:{path:saxPath,sha256:parserSha256},largestLater:extract(selected.largestLater),afterFirst:extract(selected.afterFirst)},null,2))
`
await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
