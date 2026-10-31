import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'

const expectedRepo = '/Users/taowang/projects/tockteam'
const workBase = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const originals = [
  ['user-raycast-install.ts', '85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010'],
  ['user-raycast-catalog.ts', '6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4'],
  ['user-raycast-desktop-menus.ts', '2b639a8e1fda509a5526d4d0705d7dfe3f99d71044028db5bc87c20211ed5a69'],
]
const privateNames = new Set(originals.map(([name]) => name))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = path => {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(realpathSync(path), path)
  const bytes = readFileSync(path)
  return { path, bytes:bytes.length, sha256:sha256(bytes), mode:stat.mode, dev:stat.dev, ino:stat.ino, uid:stat.uid }
}

function relocateImports(source, repoRoot) {
  const relocations = []
  const output = source.split('\n').map(line => {
    if (!/^import\b/u.test(line)) return line
    return line.replace(/\bfrom (['"])(\.\/[^'"\r\n]+)\1(;?)$/u, (match, quote, target, semicolon) => {
      const name = target.slice(2)
      if (privateNames.has(name)) return match
      assert.ok(!name.includes('..') && !name.includes('\\'))
      const absolute = join(repoRoot, 'src', name)
      relocations.push({ from:target, to:absolute })
      return `from ${quote}${absolute}${quote}${semicolon}`
    })
  }).join('\n')
  return { source:output, relocations }
}

/** Emits identity copies for the first behavioral RED; batching is not implemented yet. */
export function emitVariant({ repoRoot, directory }) {
  assert.equal(repoRoot, expectedRepo)
  assert.equal(realpathSync(repoRoot), repoRoot)
  assert.ok(isAbsolute(directory) && resolve(directory) === directory)
  assert.equal(realpathSync(directory), directory)
  const fromWork = relative(workBase, directory)
  assert.ok(fromWork.length > 0 && !isAbsolute(fromWork) && fromWork.split('/').every(part => part !== '..'))
  const directoryStat = lstatSync(directory)
  assert.ok(directoryStat.isDirectory() && !directoryStat.isSymbolicLink() && directoryStat.uid === process.getuid() && (directoryStat.mode & 0o777) === 0o700)
  assert.deepEqual(readdirSync(directory), [], 'Private source directory must be newly empty')
  const assertDirectory = () => {
    const current = lstatSync(directory)
    assert.ok(current.isDirectory() && !current.isSymbolicLink() && current.dev === directoryStat.dev && current.ino === directoryStat.ino && current.uid === directoryStat.uid && (current.mode & 0o777) === 0o700)
    assert.equal(realpathSync(directory), directory)
  }

  const inputs = originals.map(([name, expected]) => {
    const path = join(repoRoot, 'src', name), originalPin = pin(path), bytes = readFileSync(path)
    assert.equal(originalPin.sha256, expected, 'Original product source changed; do not emit a stale variant')
    assert.equal(sha256(bytes), expected)
    const source = bytes.toString('utf8')
    assert.ok(Buffer.from(source,'utf8').equals(bytes), 'Only exact UTF-8 source copies are supported')
    return { name, originalPin, bytes, ...relocateImports(source, repoRoot) }
  })
  const files = inputs.map(input => {
    assertDirectory()
    const path = join(directory,input.name)
    writeFileSync(path,input.source,{flag:'wx',mode:0o600})
    const result = pin(path)
    assert.equal(result.sha256,sha256(Buffer.from(input.source)))
    return {...result,originalSha256:input.originalPin.sha256,relocations:input.relocations}
  })
  for (const input of inputs) {
    assert.deepEqual(pin(input.originalPin.path),input.originalPin,'Original source changed during the copy')
    assert.ok(readFileSync(input.originalPin.path).equals(input.bytes))
  }
  assertDirectory()
  return { directory, files, originals:inputs.map(input=>input.originalPin), mode:'identity' }
}
