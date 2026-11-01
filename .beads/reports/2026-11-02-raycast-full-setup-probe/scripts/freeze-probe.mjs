import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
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

function pinned(row, retain = true, bound = 65536) {
  assert.ok(row && typeof row.path === 'string' && Number.isSafeInteger(row.bytes) && row.bytes > 0)
  const value = checkedFile(row.path, bound, retain)
  assert.equal(value.bytes, row.bytes, row.path + ': bytes')
  assert.equal(value.sha256, row.sha256, row.path + ': sha256')
  assert.deepEqual(value.identity, row.identity, row.path + ': identity')
  return value
}
function repositoryCurrent(config) {
  assert.equal(execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), config.sourceHead)
  assert.equal(execFileSync('/usr/bin/git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { cwd: repo, encoding: 'utf8' }), '')
}
function dependenciesCurrent(config) {
  const [publicRow, packageRow] = config.dependencyRegistries
  const publicAudit = JSON.parse(pinned(publicRow).content), packages = JSON.parse(pinned(packageRow).content)
  assert.equal(publicAudit.schemaVersion, 2); assert.equal(publicAudit.kind, 'comparison-harness-literal-source-audit')
  assert.equal(packages.schemaVersion, 1); assert.equal(packages.kind, 'comparison-harness-installed-package-source-audit')
  assert.equal(publicAudit.files.length, 131); assert.equal(packages.files.length, 46)
  assert.equal(packages.aliases.length, 14); assert.equal(packages.packageRoots.length, 12); assert.equal(packages.resolutions.length, 51)
  for (const row of [...publicAudit.files, ...packages.files]) pinned(row, false, 1048576)
  const ids = new Set(packages.files.map(row => row.id)), aliasIds = new Set(packages.aliases.map(row => row.id))
  assert.equal(ids.size, 46); assert.equal(aliasIds.size, 14)
  for (const row of packages.aliases) {
    const stat = lstatSync(row.path, { bigint: true })
    assert.deepEqual(full(stat), row.identity); assert.equal(stat.isSymbolicLink(), row.isSymbolicLink)
    assert.equal(realpathSync(row.path), row.canonicalRoot)
  }
  for (const row of packages.packageRoots) {
    assert.deepEqual(directoryPin(row.root), row.pin)
    assert.ok(ids.has(row.manifestId) && ids.has(row.entryId))
  }
  for (const row of packages.resolutions) {
    assert.ok(ids.has(row.fromId))
    assert.ok(ids.has(row.targetId))
    if (row.aliasId !== null) assert.ok(aliasIds.has(row.aliasId))
  }
  for (const path of config.publicFormat.absentCandidates) assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  const rootPackage = JSON.parse(pinned(config.publicFormat.nearest).content)
  assert.equal(rootPackage.type, 'module')
  assert.throws(() => lstatSync(join(repo, '.cache/package.json')), { code: 'ENOENT' })
  const input = JSON.parse(pinned(config.sourceInputs).content)
  for (const row of [...input.templates, input.icon, input.emitter, input.savedState, input.recipe]) pinned(row, false, 1048576)
  assert.equal(/\bimport\s*\(/u.test(pinned(input.savedState).content.toString('utf8')), false)
  for (const row of config.externalInputs) pinned(row, false, 1048576)
  pinned(config.runtime, false, 134217728); pinned(config.ledger, false, 1048576)
  for (const row of config.inputs) pinned(row)
  repositoryCurrent(config)
  return Object.freeze({ publicSourceFiles: 131, packageFiles: 46, aliases: 14, packageRoots: 12,
    retainedEntryAndLiteralResolutionRecords: 51, fileHashesAndFullIdentitiesMatched: true,
    aliasAndPackageDirectoryIdentitiesMatched: true, moduleFormatMatched: true,
    completeRuntimeClosureClaimed: false, packageOriginAuthenticationEstablished: false })
}

import { mkdirSync } from 'node:fs'
const config = {"sourceHead":"e70fc8741164f568fdafa8623f3b9046bbbcf77c","rootName":"saved-menu-full-setup-probe-01.noindex","selfName":"freeze-saved-menu-full-setup-probe-01.mjs","inputs":[{"name":"saved-menu-full-setup-probe-parent-03.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-parent-03.mjs","bytes":45255,"sha256":"a93142d122a34aeb39a4f66ae583cf9a2f044392194237898aad089d93df9394","identity":{"dev":"16777234","ino":"521634016","uid":"501","mode":"33152","size":"45255","mtimeNs":"1793566362575556577","ctimeNs":"1793566362575556577"}},{"name":"saved-menu-full-setup-probe-child-05.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-child-05.mjs","bytes":24126,"sha256":"3c8a9828158a26def344e5807b984c59ffc2a050a5bb8bf73378fda1254f5468","identity":{"dev":"16777234","ino":"521634015","uid":"501","mode":"33152","size":"24126","mtimeNs":"1793566362546656845","ctimeNs":"1793566362546656845"}},{"name":"saved-menu-full-setup-failure.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-failure.mjs","bytes":2013,"sha256":"491fd9f27e73c3afee367ab1d60196a1897381892af0cb144b1276a8ac8dc1f2","identity":{"dev":"16777234","ino":"521632504","uid":"501","mode":"33152","size":"2013","mtimeNs":"1793564518407517687","ctimeNs":"1793564518407517687"}},{"name":"saved-menu-snapshot-deadlines.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-deadlines.mjs","bytes":3392,"sha256":"edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21","identity":{"dev":"16777234","ino":"521254575","uid":"501","mode":"33188","size":"3392","mtimeNs":"1793481023540637588","ctimeNs":"1793481023540637588"}},{"name":"saved-menu-snapshot-resources.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-resources.mjs","bytes":4479,"sha256":"c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28","identity":{"dev":"16777234","ino":"521254055","uid":"501","mode":"33188","size":"4479","mtimeNs":"1793480991486296246","ctimeNs":"1793480991486296246"}},{"name":"saved-menu-worker-progress-parent-port.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port.mjs","bytes":5752,"sha256":"3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74","identity":{"dev":"16777234","ino":"521573466","uid":"501","mode":"33152","size":"5752","mtimeNs":"1793517047784101851","ctimeNs":"1793517047784101851"}},{"name":"saved-menu-comparison-guarded-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness.mjs","bytes":9265,"sha256":"a87c76ee0d5ce6eb5b41959b34781c90c43c104684d0e43e07444ca8340508df","identity":{"dev":"16777234","ino":"521606239","uid":"501","mode":"33152","size":"9265","mtimeNs":"1793541328425041999","ctimeNs":"1793541328425041999"}},{"name":"saved-menu-full-setup-progress.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-progress.mjs","bytes":6513,"sha256":"1ffb9d2a5feffdd8957cbd41a1b95239f0b41b1f3d2d73e61cd8ea5831d47ff7","identity":{"dev":"16777234","ino":"521630037","uid":"501","mode":"33152","size":"6513","mtimeNs":"1793562788740669989","ctimeNs":"1793562788740669989"}},{"name":"saved-menu-worker-progress.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress.mjs","bytes":15105,"sha256":"0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5","identity":{"dev":"16777234","ino":"521569218","uid":"501","mode":"33152","size":"15105","mtimeNs":"1793514136047845482","ctimeNs":"1793514136047845482"}},{"name":"saved-menu-comparison-full-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-harness.mjs","bytes":5400,"sha256":"6800104f2f8089a2627b7a6adacac7beaf34abf2ee4474a2c28ed945f6d95dad","identity":{"dev":"16777234","ino":"521616751","uid":"501","mode":"33152","size":"5400","mtimeNs":"1793556107330283268","ctimeNs":"1793556107330283268"}},{"name":"saved-menu-snapshot-port-promises.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-port-promises.mjs","bytes":1444,"sha256":"c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d","identity":{"dev":"16777234","ino":"521255927","uid":"501","mode":"33188","size":"1444","mtimeNs":"1793480991486025483","ctimeNs":"1793480991486025483"}},{"name":"saved-menu-comparison-full-fixture-owner.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-fixture-owner.mjs","bytes":15508,"sha256":"c3f65f2a5319e9e80548cc1fe53a9bfdc7225f78177112b26e84ba6def8e8264","identity":{"dev":"16777234","ino":"521623061","uid":"501","mode":"33152","size":"15508","mtimeNs":"1793567137443411370","ctimeNs":"1793567137443411370"}},{"name":"saved-menu-comparison-full-recipe-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-recipe-01.mjs","bytes":14453,"sha256":"2c24d79d83f3e9254fe2f7825da93dea67450138098c0f9e73af2a964745dfde","identity":{"dev":"16777234","ino":"521623085","uid":"501","mode":"33152","size":"14453","mtimeNs":"1793555125626906455","ctimeNs":"1793555125626906455"}},{"name":"saved-menu-comparison-guarded-tiny-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-tiny-harness.mjs","bytes":22185,"sha256":"38e3c51b84e0dbb0e3fdacc484154962f4048c583375089a78f22251480cbc60","identity":{"dev":"16777234","ino":"521607717","uid":"501","mode":"33152","size":"22185","mtimeNs":"1793543162061924647","ctimeNs":"1793543162061924647"}},{"name":"saved-menu-fixture-mutation-witness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-mutation-witness.mjs","bytes":42312,"sha256":"0c32e76a61e4e78c7bba04100d76387e8ce82397a769a32eff694289478e25a2","identity":{"dev":"16777234","ino":"521550182","uid":"501","mode":"33152","size":"42312","mtimeNs":"1793535186689864593","ctimeNs":"1793535186689864593"}},{"name":"saved-menu-comparison-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness.mjs","bytes":15931,"sha256":"02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda","identity":{"dev":"16777234","ino":"521532238","uid":"501","mode":"33188","size":"15931","mtimeNs":"1793497423551153644","ctimeNs":"1793497423551153644"}},{"name":"saved-menu-comparison-sampling.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-sampling.mjs","bytes":6681,"sha256":"6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392","identity":{"dev":"16777234","ino":"521525095","uid":"501","mode":"33188","size":"6681","mtimeNs":"1793494668726652627","ctimeNs":"1793494668726652627"}},{"name":"saved-menu-comparison-native.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-native.mjs","bytes":6132,"sha256":"f0c255f9d098cb39b60cc8ff9753269e005994f16ea81fbbefeaaa06630febfb","identity":{"dev":"16777234","ino":"521526736","uid":"501","mode":"33188","size":"6132","mtimeNs":"1793495624522393630","ctimeNs":"1793495624522393630"}},{"name":"saved-menu-fixture-fs-hooks.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-fs-hooks.mjs","bytes":6072,"sha256":"8be917305d02682c7610be66499c19b45e5bc8466eebb928983c83c000356356","identity":{"dev":"16777234","ino":"521542372","uid":"501","mode":"33188","size":"6072","mtimeNs":"1793501286875207911","ctimeNs":"1793501286875207911"}},{"name":"saved-menu-fixture-file-handle-hooks.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-file-handle-hooks.mjs","bytes":6168,"sha256":"b41082dbea8cce1aeeabeb42272e15076e9818450c8fb4523bbf2ab877943909","identity":{"dev":"16777234","ino":"521546003","uid":"501","mode":"33152","size":"6168","mtimeNs":"1793502105102853049","ctimeNs":"1793502105102853049"}},{"name":"saved-menu-readonly-file-url.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-readonly-file-url.mjs","bytes":839,"sha256":"dd780a195871f072a9798b6785b2c6f0a161b8c737e03bced288e895a8f6d30b","identity":{"dev":"16777234","ino":"521599572","uid":"501","mode":"33152","size":"839","mtimeNs":"1793535186685505379","ctimeNs":"1793535186685505379"}},{"name":"saved-menu-batch-variant.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-batch-variant.mjs","bytes":15138,"sha256":"9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f","identity":{"dev":"16777234","ino":"521234398","uid":"501","mode":"33188","size":"15138","mtimeNs":"1793475832158389829","ctimeNs":"1793475832158389829"}},{"name":"saved-menu-snapshot-progress.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-progress.mjs","bytes":2285,"sha256":"8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e","identity":{"dev":"16777234","ino":"521250886","uid":"501","mode":"33188","size":"2285","mtimeNs":"1793479252763155047","ctimeNs":"1793479252763155047"}},{"name":"saved-menu-comparison-full-variant-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-variant-01.mjs","bytes":15522,"sha256":"667607197bcb1bf5821b12d8f08f6f00e2732fa16b453afbfefba2a8295928ac","identity":{"dev":"16777234","ino":"521634573","uid":"501","mode":"33152","size":"15522","mtimeNs":"1793567137417039817","ctimeNs":"1793567137417039817"}},{"name":"saved-menu-full-variant-scope.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-variant-scope.mjs","bytes":1831,"sha256":"53d454d77a0d5fa37244bfdc70bfefe71a80b95599d251a3523928d9eb91bc98","identity":{"dev":"16777234","ino":"521634449","uid":"501","mode":"33152","size":"1831","mtimeNs":"1793567109554403564","ctimeNs":"1793567109554403564"}},{"name":"saved-menu-snapshot-progress-writer.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-progress-writer.mjs","bytes":4018,"sha256":"438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d","identity":{"dev":"16777234","ino":"521251540","uid":"501","mode":"33188","size":"4018","mtimeNs":"1793479647132311968","ctimeNs":"1793479647132311968"}}],"runtime":{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},"ledger":{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json","bytes":880735,"sha256":"09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257","identity":{"dev":"16777234","ino":"521218378","uid":"501","mode":"33152","size":"880735","mtimeNs":"1793472386557062111","ctimeNs":"1793472386557062111"}},"dependencyRegistries":[{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-11-02-raycast-comparison-full-source/public-source-audit.json","bytes":50616,"sha256":"27eb4486968464b3104bda866944d66aa7dbcea7c021993ea6f67009d41a61ea","identity":{"dev":"16777234","ino":"521626207","uid":"501","mode":"33152","size":"50616","mtimeNs":"1793558380093484031","ctimeNs":"1793558380093484031"}},{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-11-02-raycast-comparison-full-source/package-source-audit.json","bytes":49748,"sha256":"f07c312ff29eaba619f329cbfb0b5a6bec830e2a517336be936c91f9697caf3a","identity":{"dev":"16777234","ino":"521626208","uid":"501","mode":"33152","size":"49748","mtimeNs":"1793558380099380936","ctimeNs":"1793558380099380936"}}],"sourceInputs":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-setup-source-inputs-02.json","bytes":4872,"sha256":"138cdb0fdd1fce5abdc901d2d819516ef7d6c9843fe4130c950dc97f2e86ca60","identity":{"dev":"16777234","ino":"521624078","uid":"501","mode":"33152","size":"4872","mtimeNs":"1793556042060473681","ctimeNs":"1793556042060473681"}},"publicFormat":{"label":"repository public TypeScript","start":"/Users/taowang/projects/tockteam/src","nearest":{"path":"/Users/taowang/projects/tockteam/package.json","bytes":12397,"sha256":"e5a87c33b11a48ab61e8892563a56d438ab9a007cb75a62537e7af3f29d39318","identity":{"dev":"16777234","ino":"443833219","uid":"501","mode":"33188","size":"12397","mtimeNs":"1792803285091196058","ctimeNs":"1792803285091196058"},"type":"module"},"absentCandidates":["/Users/taowang/projects/tockteam/src/package.json"]},"externalInputs":[{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs","bytes":12476,"sha256":"ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b","identity":{"dev":"16777234","ino":"521498467","uid":"501","mode":"33188","size":"12476","mtimeNs":"1793488642937336115","ctimeNs":"1793488642937336115"}},{"path":"/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs","bytes":13545,"sha256":"0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0","identity":{"dev":"16777234","ino":"516805479","uid":"501","mode":"33188","size":"13545","mtimeNs":"1793323895716057435","ctimeNs":"1793323895716057435"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-fixture-source-02.noindex/saved-menu-full-fixture.mjs","bytes":14453,"sha256":"2c24d79d83f3e9254fe2f7825da93dea67450138098c0f9e73af2a964745dfde","identity":{"dev":"16777234","ino":"521538827","uid":"501","mode":"33152","size":"14453","mtimeNs":"1793499114401882110","ctimeNs":"1793499114401882110"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-fixture-source-02.noindex/variant.json","bytes":10870,"sha256":"59ffd03a4feb5e8c5d2e47c65f143fb2d298dcad03281555c468ca3403b4ddac","identity":{"dev":"16777234","ino":"521538828","uid":"501","mode":"33152","size":"10870","mtimeNs":"1793499114407391686","ctimeNs":"1793499114407391686"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-work-closure-03.json","bytes":34690,"sha256":"531430e71e55953c972406b8143cc31f704a35434d5ca5838f654d542465570b","identity":{"dev":"16777234","ino":"521634716","uid":"501","mode":"33152","size":"34690","mtimeNs":"1793567328192169401","ctimeNs":"1793567328192218441"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-parent-review-02.json","bytes":8015,"sha256":"7fcf64c16a0381080585134d1a31fee42dbcf311794a821c04238b2d19d0d9c4","identity":{"dev":"16777234","ino":"521634163","uid":"501","mode":"33152","size":"8015","mtimeNs":"1793566542659861177","ctimeNs":"1793566542659861177"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-variant-source-review-01.json","bytes":6391,"sha256":"a84ce55bdfc6cfcd1c91d6f037a767ea86a5cca76efb69cc42bc36d08b763a97","identity":{"dev":"16777234","ino":"521634642","uid":"501","mode":"33152","size":"6391","mtimeNs":"1793567263620263918","ctimeNs":"1793567263620263918"}}]}
const selfPath = join(work, config.selfName), self = checkedFile(selfPath, 65536)
assert.equal(self.sha256, process.env.TOCKTEAM_FULL_SETUP_FREEZER_SHA256)
assert.match(self.sha256, /^[a-f0-9]{64}$/u)
const selfPin = { path: selfPath, bytes: self.bytes, sha256: self.sha256, identity: self.identity }
const before = dependenciesCurrent(config)
const data = config.inputs.map(row => ({ row, file: pinned(row) }))
assert.equal(new Set(config.inputs.map(row => row.name)).size, config.inputs.length)
for (const row of config.inputs) assert.equal(row.name, basename(row.path))
const fixtureParent = directoryPin(join(repo, '.cache'))
const parent = directoryPin(work), root = join(work, config.rootName)
assert.match(config.rootName, /^saved-menu-full-setup-probe-[0-9]{2}\.noindex$/u)
assert.throws(() => lstatSync(root), { code: 'ENOENT' })
mkdirSync(root, { mode: 0o700 })
const rootPin = directoryPin(root, true), sourceDirectory = join(root, 'sources')
mkdirSync(sourceDirectory, { mode: 0o700 })
const sourcePin = directoryPin(sourceDirectory, true)
const guard = () => {
  assert.deepEqual(directoryPin(work), parent)
  assert.deepEqual(directoryPin(root, true), rootPin)
  assert.deepEqual(directoryPin(sourceDirectory, true), sourcePin)
}
function put(directory, name, bytes) {
  guard(); assert.ok([root, sourceDirectory].includes(directory))
  assert.match(name, /^[A-Za-z0-9_.-]+$/u); assert.notEqual(name, '.'); assert.notEqual(name, '..')
  assert.ok(Buffer.isBuffer(bytes) && bytes.length <= 65536)
  const path = join(directory, name)
  assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  const fd = openSync(path, 'wx', 0o600), errors = []
  try { writeFileSync(fd, bytes); fsyncSync(fd) } catch (reason) { errors.push(reason) }
  try { closeSync(fd) } catch (reason) { errors.push(reason) }
  if (errors.length) throw new AggregateError(errors, 'Exclusive freeze write/close failed')
  const saved = checkedFile(path, 65536)
  assert.ok(saved.content.equals(bytes)); assert.equal(Number(saved.identity.mode) & 0o777, 0o600)
  guard()
  return { path, name, bytes: saved.bytes, sha256: saved.sha256, identity: saved.identity }
}
const copies = data.map(({ row, file }) => ({
  original: row, copy: put(sourceDirectory, row.name, file.content),
}))
const plan = { schemaVersion: 1, kind: 'owned-full-recipe-setup-probe', sourceHead: config.sourceHead,
  root, rootPin, sourceDirectory, sourcePin, parent, fixtureParent, copies, config, freezer: selfPin,
  dependencyCheckBeforeFreeze: before,
  limits: { setupMilliseconds: 2700000, overallMilliseconds: 3600000, maximumAttempts: 1,
    minimumAvailableBytes: 4294967296, minimumFreeBytes: 536870912, minimumTotalBytes: 8589934592,
    minimumNonzeroConstrainedBytes: 4294967296, maximumRssBytes: 2147483648, minimumDiskBytes: 12884901888 },
  effectScope: { setupAndCreatorDisposalOnly: true, realHostResourceAdmission: true, fixtureClockReads: true,
    publicTypeScriptAndFullRecipeImports: true, maximumFreshChildren: 1,
    comparison: false, nativeAddonLoads: false, digestJobs: false, measureCalls: false,
    gui: false, app: false, account: false, installedState: false },
  parentFixtureCleanupAuthority: false, noAutomaticRetry: true,
  historicalSourceInputsOwnerDraftIsNotSelected: true, completeRuntimeClosureClaimed: false,
  packageOriginAuthenticationEstablished: false, probeInvokedByFreeze: false, fullGoalComplete: false }
const owner = put(root, 'owner.json', Buffer.from(JSON.stringify(plan) + '\n'))
const local = copies.map(row => ({ name: 'sources/' + row.copy.name, sha256: row.copy.sha256 }))
  .concat({ name: 'owner.json', sha256: owner.sha256 }).sort((a,b) => a.name < b.name ? -1 : 1)
const externalMap = new Map([...config.inputs, ...config.externalInputs, ...config.dependencyRegistries,
  config.sourceInputs, config.publicFormat.nearest, config.runtime, config.ledger, selfPin].map(row => [row.path, row]))
const external = [...externalMap.values()].sort((a,b) => a.path < b.path ? -1 : 1)
const sums = put(root, 'SHA256SUMS', Buffer.from(local.map(row => row.sha256 + '  ' + row.name).join('\n') + '\n'))
const externalSums = put(root, 'EXTERNAL-SHA256SUMS', Buffer.from(external.map(row => row.sha256 + '  ' + row.path).join('\n') + '\n'))
guard()
assert.deepEqual(readdirSync(root).sort(), ['owner.json','sources','SHA256SUMS','EXTERNAL-SHA256SUMS'].sort())
assert.deepEqual(readdirSync(sourceDirectory).sort(), config.inputs.map(row => row.name).sort())
for (const row of copies) pinned(row.copy)
assert.deepEqual(directoryPin(join(repo,'.cache')), fixtureParent)
const after = dependenciesCurrent(config)
assert.deepEqual(after, before)
pinned(selfPin)
console.log(JSON.stringify({ root, rootPin, sourcePin, parent, fixtureParent, owner, sums, externalSums, freezer: selfPin,
  copiedSources: copies.length, localChecksumEntries: local.length, externalChecksumEntries: external.length,
  dependenciesMatchedBeforeAndAfterFreeze: true, probeInvoked: false, fullGoalComplete: false }))
