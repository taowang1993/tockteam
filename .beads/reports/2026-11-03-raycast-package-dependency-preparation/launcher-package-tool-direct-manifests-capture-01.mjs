import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 1)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, ['--input-type=module'])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)


function saveNew(name, content) {
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}


const { readlinkSync } = await import('node:fs')
const { resolve, isAbsolute, relative } = await import('node:path')
const aliasPin = {
  path: join(work, 'launcher-package-tool-direct-aliases-01.json'),
  bytes: 13988,
  sha256: 'cbd02cebd60db291e0c3f161f09d3e4c4548ce1f7712f77939e8d473a98b2390',
  identity: { dev:'16777234', ino:'521866651', uid:'501', mode:'33152', size:'13988', mtimeNs:'1793662014563192773', ctimeNs:'1793662014563192773' },
}
const sourceFile = checkedFile(aliasPin.path, 65536, true)
assert.equal(sourceFile.bytes, aliasPin.bytes)
assert.equal(sourceFile.sha256, aliasPin.sha256)
assert.deepEqual(sourceFile.identity, aliasPin.identity)
const source = JSON.parse(sourceFile.content.toString('utf8'))
assert.equal(source.schema, 'launcher-package-tool-direct-aliases/v1')
assert.equal(source.head, '3cd74b3655cde8c460d4e578233ef96be8e661b3')
assert.equal(source.edges.length, 13)
assert.equal(source.directories.length, 8)
const currentUid = BigInt(process.getuid())
const pnpmRoot = join(repo, 'node_modules/.pnpm')
const fields = ['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const sameIdentity = (actual, expected) => assert.deepEqual(actual, expected)
function trueDirectory(path, expected) {
  assert.equal(realpathSync(path), path, 'Candidate directory is not canonical')
  const stat = lstatSync(path, { bigint:true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === currentUid, 'Expected an owned true directory')
  assert.equal(Number(stat.mode) & 0o022, 0, 'Candidate directory is group/other writable')
  const identity = full(stat)
  if (expected) sameIdentity(identity, expected)
  return identity
}
function guardSavedDirectories() {
  for (const item of source.directories) trueDirectory(item.path, item.identity)
}
function guardAliases() {
  for (const edge of source.edges) {
    const stat = lstatSync(edge.aliasPath, { bigint:true })
    assert.ok(stat.isSymbolicLink() && stat.uid === currentUid, 'Expected an owned alias symlink')
    sameIdentity(full(stat), edge.identity)
    assert.equal(readlinkSync(edge.aliasPath), edge.literalTarget, 'Alias literal changed')
  }
}
function checkedAliasSource() {
  const checked = checkedFile(aliasPin.path, 65536, true)
  assert.equal(checked.bytes, aliasPin.bytes)
  assert.equal(checked.sha256, aliasPin.sha256)
  sameIdentity(checked.identity, aliasPin.identity)
  assert.ok(checked.content.equals(sourceFile.content))
}
function normalizedCandidate(edge) {
  assert.equal(edge.kind, 'symlink')
  assert.equal(edge.present, true)
  assert.equal(typeof edge.dependency, 'string')
  assert.equal(typeof edge.specifier, 'string')
  assert.ok(edge.dependency.length > 0 && edge.specifier.length > 0)
  const literal = edge.literalTarget
  assert.ok(typeof literal === 'string' && literal.length > 0 && !isAbsolute(literal) && !literal.includes('\\') && !literal.includes('\0'))
  const parts = literal.split('/')
  assert.ok(parts.every(part => part.length > 0), 'Alias target contains an empty path component')
  let ordinarySeen = false
  for (const part of parts) {
    if (part === '.' || part === '..') assert.equal(ordinarySeen, false, 'Dot components must lead the literal')
    else ordinarySeen = true
  }
  const target = resolve(dirname(edge.aliasPath), literal)
  assert.ok(target !== pnpmRoot && target.startsWith(pnpmRoot + '/'), 'Normalized target is outside the strict pnpm package root')
  const manifestPath = join(target, 'package.json')
  assert.ok(manifestPath.startsWith(pnpmRoot + '/'))
  return { target, manifestPath }
}
assert.equal(new Set(source.edges.map(edge => edge.aliasPath)).size, 13, 'Alias paths must be unique')
const planned = source.edges.map(edge => ({ edge, ...normalizedCandidate(edge) }))
assert.equal(new Set(planned.map(item => item.target)).size, 13, 'Candidate target roots must be unique')
assert.equal(new Set(planned.map(item => item.manifestPath)).size, 13, 'Candidate manifest paths must be unique')
for (const edge of source.edges) {
  assert.ok(isAbsolute(edge.aliasPath))
  assert.ok(edge.aliasPath.startsWith(pnpmRoot + '/'))
  const expectedParent = dirname(edge.aliasPath)
  assert.ok(source.directories.some(dir => dir.path === expectedParent), 'Alias parent directory is not in the pinned parent set')
}
checkedAliasSource()
guardSavedDirectories()
guardAliases()
process.stderr.write(JSON.stringify({ phase:'reading-candidate-manifests', nodes:planned.length }) + '\n')
const manifestKeys = ['name','version','type','main','bin','engines','dependencies','optionalDependencies','peerDependencies','peerDependenciesMeta','scripts','os','cpu','libc','exports','config']
const nodes = []
for (const item of planned) {
  const targetRootIdentity = trueDirectory(item.target)
  const manifest = checkedFile(item.manifestPath, 65536, true)
  const declarations = JSON.parse(manifest.content.toString('utf8'))
  assert.equal(declarations.name, item.edge.dependency, 'Candidate manifest name does not match pinned edge')
  const staticDeclarations = {}
  for (const key of manifestKeys) if (Object.hasOwn(declarations, key)) staticDeclarations[key] = declarations[key]
  nodes.push({
    role:item.edge.role,
    name:item.edge.dependency,
    specifier:item.edge.specifier,
    originatingPinnedEdge:{ aliasPath:item.edge.aliasPath, literalTarget:item.edge.literalTarget, identity:item.edge.identity },
    normalizedCanonicalTarget:item.target,
    targetRootIdentity,
    manifest:{ path:item.manifestPath, bytes:manifest.bytes, sha256:manifest.sha256, identity:manifest.identity },
    staticDeclarations,
  })
}
checkedAliasSource()
guardSavedDirectories()
guardAliases()
for (const node of nodes) {
  sameIdentity(trueDirectory(node.normalizedCanonicalTarget), node.targetRootIdentity)
  const current = checkedFile(node.manifest.path, 65536, true)
  assert.equal(current.bytes, node.manifest.bytes)
  assert.equal(current.sha256, node.manifest.sha256)
  sameIdentity(current.identity, node.manifest.identity)
}
const result = {
  schema:'launcher-package-tool-direct-manifests/v1',
  provisionalUntilObservedExternalTerminal:true,
  source:{ name:basename(aliasPin.path), path:aliasPin.path, bytes:aliasPin.bytes, sha256:aliasPin.sha256, identity:aliasPin.identity, declarationsSource:source.source },
  nodes,
  allSavedDirectoriesAndAliasesStableAfterRead:true,
  allCandidateRootsAndManifestsStableAfterRead:true,
  dependencyGraphAdmitted:false,
  toolExecutionAdmitted:false,
  actualDependencyResolution:false,
  wholeGoalComplete:false,
}
const outputPin = saveNew('launcher-package-tool-direct-manifests-01.json', JSON.stringify(result))
process.stderr.write(JSON.stringify({ phase:'candidate-manifests-captured', nodes:nodes.length, bytes:outputPin.bytes }) + '\n')
console.log(JSON.stringify({ result:outputPin, nodes:nodes.length, toolExecutionAdmitted:false }))
