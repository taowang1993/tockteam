import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'

const repo='/Users/taowang/projects/tockteam'
const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const benchmark=join(repo,'scripts/user-raycast-roster-benchmark.mjs')
const helper=join(repo,'scripts/user-raycast-roster-saved-state.mjs')
const originalSHA='0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9'
const helperSHA='0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const pin=path=>{
  const stat=lstatSync(path)
  assert.ok(stat.isFile()&&!stat.isSymbolicLink());assert.equal(realpathSync(path),path)
  const bytes=readFileSync(path)
  return {path,bytes:bytes.length,sha256:sha(bytes),dev:stat.dev,ino:stat.ino,uid:stat.uid,mode:stat.mode}
}

/** Test adapter only: copy the existing policy, without running the benchmark. */
export function emitSetupCleanupVariant({directory}) {
  assert.ok(isAbsolute(directory)&&resolve(directory)===directory)
  const below=relative(work,directory)
  assert.ok(below&&!isAbsolute(below)&&below.split('/').every(part=>part!=='..'))
  assert.equal(realpathSync(directory),directory)
  const owner=lstatSync(directory)
  assert.ok(owner.isDirectory()&&!owner.isSymbolicLink()&&owner.uid===process.getuid()&&(owner.mode&0o777)===0o700)
  assert.deepEqual(readdirSync(directory),[])
  const guard=()=>{
    const now=lstatSync(directory)
    assert.ok(now.isDirectory()&&!now.isSymbolicLink()&&now.dev===owner.dev&&now.ino===owner.ino&&now.uid===owner.uid&&(now.mode&0o777)===0o700)
    assert.equal(realpathSync(directory),directory)
  }
  const sourcePin=pin(benchmark),helperPin=pin(helper)
  assert.equal(sourcePin.sha256,originalSHA);assert.equal(helperPin.sha256,helperSHA)
  const bytes=readFileSync(benchmark)
  assert.equal(sha(bytes),originalSHA)
  const source=bytes.toString('utf8')
  assert.ok(Buffer.from(source).equals(bytes))
  const start='  let cleanup\n  try {\n'
  const terminal='  console.log(JSON.stringify(output))\n  if (failure) process.exitCode = 1\n'
  assert.equal(source.split(start).length,2)
  assert.equal(source.split(terminal).length,2)
  const from=source.indexOf(start),to=source.indexOf(terminal,from)
  assert.ok(from>=0&&to>from)
  assert.equal(source.slice(to),terminal+'}\n')
  const originalBlock=source.slice(from,to)
  const moduleSource=`import { lstatSync, realpathSync } from 'node:fs'
import { removeRosterFixture } from '${helper}'

// This body is the pinned existing cleanup policy, not the benchmark entrypoint.
export function finalizeFixture({ createdRoot, rootIdentity, rootRealPath, fixtureSnapshot, report, failure }) {
${originalBlock}  return { output, exitCode: failure ? 1 : 0 }
}
`
  guard()
  const modulePath=join(directory,'fixture-cleanup.mjs')
  writeFileSync(modulePath,moduleSource,{flag:'wx',mode:0o600})
  const modulePin=pin(modulePath)
  assert.equal(modulePin.sha256,sha(Buffer.from(moduleSource)))
  assert.deepEqual(pin(benchmark),sourcePin);assert.deepEqual(pin(helper),helperPin)
  guard()
  return {directory,modulePath,modulePin,sourcePin,helperPin,originalBlock,
    transformation:'Copy the exact existing cleanup block; return its output and exit code instead of logging or changing process.exitCode. No cleanup policy changes.'}
}
