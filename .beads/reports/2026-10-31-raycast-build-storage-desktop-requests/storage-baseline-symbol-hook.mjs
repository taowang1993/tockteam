import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
const directory = '/Users/taowang/Documents/Codex/2026-10-31/read/work/'
const helperURL = 'file:///Users/taowang/projects/tockteam/scripts/user-raycast-root-search-proof.mjs'
registerHooks({ load(url, context, nextLoad) {
  if (url !== helperURL) return nextLoad(url, context)
  const baseline = readFileSync(directory + 'storage-baseline-root-search-2ef446ef.mjs', 'utf8')
  const needle = "readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')"
  if (baseline.split(needle).length !== 2) throw Error('Expected one baseline Main source read')
  return { format: 'module', source: baseline.replace(needle, `readFileSync(${JSON.stringify(directory + 'storage-baseline-main-2ef446ef.ts')}, 'utf8')`), shortCircuit: true }
} })
