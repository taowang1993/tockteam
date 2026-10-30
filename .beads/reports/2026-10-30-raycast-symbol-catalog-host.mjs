import assert from 'node:assert/strict'
import { loadLauncherSymbolCatalog } from '/Users/taowang/projects/tockteam/src/launcher-mac-symbol-catalog.ts'

const catalog = await loadLauncherSymbolCatalog()
const all = catalog.search('', { category: 'all', limit: 32 })
const coffee = catalog.search('coffee')
const result = {
  kind: 'Public Mac Symbol Metadata Only',
  source: catalog.source,
  total: all.total,
  categories: catalog.categories.length,
  firstPageCount: all.symbols.length,
  coffee: coffee.symbols.map(row => row.name),
  restrictedIphonePresent: catalog.has('iphone'),
  localizedCharacterPresent: catalog.has('character.ar'),
  frozen: Object.isFrozen(catalog) && Object.isFrozen(all) && Object.isFrozen(all.symbols),
  nativeCodeLoaded: false,
  guiLaunched: false,
}
process.stdout.write(JSON.stringify(result, null, 2) + '\n')
assert.equal(catalog.source, 'system', 'The already observed local CoreGlyphs metadata must parse')
assert.ok(all.total > 32)
assert.ok(coffee.symbols.some(row => row.name === 'cup.and.saucer'))
assert.equal(result.restrictedIphonePresent, false)
assert.equal(result.localizedCharacterPresent, false)
assert.equal(result.frozen, true)
