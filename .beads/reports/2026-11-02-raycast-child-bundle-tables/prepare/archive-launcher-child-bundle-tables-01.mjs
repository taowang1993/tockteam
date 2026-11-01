import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.argv[1], join(work, 'archive-launcher-child-bundle-tables-01.mjs'))
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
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

import { mkdirSync, opendirSync } from 'node:fs'
const head='3f86e399a1162ba5dc47edd4674ef63a8b1db9cb'
const relativeRoot='.beads/reports/2026-11-02-raycast-child-bundle-tables'
const archive=join(repo,relativeRoot),parent=directoryPin(dirname(archive))
const entries=[{"relativePath":"report.md","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-child-bundle-tables-report-02.md","bytes":6757,"sha256":"4421aa7751caf390d1669d9968b3d85f6c44ae032c189c8692039e595639f205","identity":{"dev":"16777234","ino":"521758287","uid":"501","mode":"33152","size":"6757","mtimeNs":"1793575440168290643","ctimeNs":"1793575440168290643"}},"role":"selected-report"},{"relativePath":"drafts/report-01.md","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-child-bundle-tables-report-01.md","bytes":6727,"sha256":"ccba3b6c0f5e7c7851522feb0532d5b600b2da7189d06e3a5e414c6e2748631b","identity":{"dev":"16777234","ino":"521758274","uid":"501","mode":"33152","size":"6727","mtimeNs":"1793575419386001109","ctimeNs":"1793575419386001109"}},"role":"superseded-report-draft"},{"relativePath":"source/launcher-command-shortcuts-before-bundle-tables-01.ts","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-command-shortcuts-before-bundle-tables-01.ts","bytes":5980,"sha256":"470c17404408d95bd9b881d92a1e182d4c9f14965026240a769ca66f8bcac02f","identity":{"dev":"16777234","ino":"521754161","uid":"501","mode":"33152","size":"5980","mtimeNs":"1793571989249135896","ctimeNs":"1793571989249135896"}},"role":"original-source-snapshot"},{"relativePath":"source/launcher-extension-appearances-before-bundle-tables-01.ts","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-extension-appearances-before-bundle-tables-01.ts","bytes":3909,"sha256":"a3788243f5afdbadb0fc0583afbd9e529d8b0caf177d2277bf060608f09f7dc6","identity":{"dev":"16777234","ino":"521754162","uid":"501","mode":"33152","size":"3909","mtimeNs":"1793571989263797005","ctimeNs":"1793571989263797005"}},"role":"original-source-snapshot"},{"relativePath":"source/launcher-settings-key-bundle.test.ts","source":{"path":"/Users/taowang/projects/tockteam/tests/launcher-settings-key-bundle.test.ts","bytes":2468,"sha256":"816a1daa7975358b485f5ed6af3459c176792c2e547f686ec3db6f2c65c352e7","identity":{"dev":"16777234","ino":"521754163","uid":"501","mode":"33188","size":"2468","mtimeNs":"1793571989267628559","ctimeNs":"1793571989267628559"}},"role":"unchanged-regression-test"},{"relativePath":"source/launcher-command-shortcuts-after-bundle-tables-01.ts","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-command-shortcuts-after-bundle-tables-01.ts","bytes":6060,"sha256":"00f7771bf56e91b988a34ee3d282567f4f8fc031d34a33e0c3e3b43452478755","identity":{"dev":"16777234","ino":"521754217","uid":"501","mode":"33152","size":"6060","mtimeNs":"1793572093800617568","ctimeNs":"1793572093800617568"}},"role":"source-snapshot"},{"relativePath":"source/launcher-extension-appearances-after-bundle-tables-01.ts","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-extension-appearances-after-bundle-tables-01.ts","bytes":3973,"sha256":"82a2a908d225abd04df149c755a577565477b9bc5c704a06d91bb2dc13cea3b9","identity":{"dev":"16777234","ino":"521754218","uid":"501","mode":"33152","size":"3973","mtimeNs":"1793572093805013855","ctimeNs":"1793572093805013855"}},"role":"source-snapshot"},{"relativePath":"source/launcher-command-shortcuts-after-bundle-tables-02.ts","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-command-shortcuts-after-bundle-tables-02.ts","bytes":6054,"sha256":"74ae5986fab81250076ac05dec34fdafcd1539d91bf3d018863ed3ae6d91273c","identity":{"dev":"16777234","ino":"521754279","uid":"501","mode":"33152","size":"6054","mtimeNs":"1793572170703771671","ctimeNs":"1793572170703771671"}},"role":"source-snapshot"},{"relativePath":"source/launcher-extension-appearances-after-bundle-tables-02.ts","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-extension-appearances-after-bundle-tables-02.ts","bytes":3973,"sha256":"82a2a908d225abd04df149c755a577565477b9bc5c704a06d91bb2dc13cea3b9","identity":{"dev":"16777234","ino":"521754280","uid":"501","mode":"33152","size":"3973","mtimeNs":"1793572170727834505","ctimeNs":"1793572170727834505"}},"role":"source-snapshot"},{"relativePath":"source/launcher-settings-key-bundle-pre-red-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-key-bundle-pre-red-01.json","bytes":3460,"sha256":"9298dceab3fb1f7346e0e2b9874b4295ff3692cf122606b3e7b22f929bcb01d1","identity":{"dev":"16777234","ino":"521754164","uid":"501","mode":"33152","size":"3460","mtimeNs":"1793571989271513445","ctimeNs":"1793571989271513445"}},"role":"pre-red-record"},{"relativePath":"source/launcher-settings-key-bundle-red-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-key-bundle-red-01.json","bytes":4424,"sha256":"965708bad566cf5900368c7a747b4108992cb44f97ceccef3f291043f2c4323c","identity":{"dev":"16777234","ino":"521754192","uid":"501","mode":"33152","size":"4424","mtimeNs":"1793572058049661294","ctimeNs":"1793572058049661294"}},"role":"actual-test-record"},{"relativePath":"source/launcher-settings-key-bundle-first-fix-failed-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-key-bundle-first-fix-failed-01.json","bytes":7193,"sha256":"7b754c4dec360662b1521bf9420d63c9b2076c97357ed1238529b01749df7441","identity":{"dev":"16777234","ino":"521754269","uid":"501","mode":"33152","size":"7193","mtimeNs":"1793572159073805307","ctimeNs":"1793572159073805307"}},"role":"actual-test-record"},{"relativePath":"source/launcher-settings-key-bundle-green-02.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-key-bundle-green-02.json","bytes":6204,"sha256":"46456442e11f307252c6a21dd1c0dc65efdd3abdf0dfcf0f7d48d50a0f4c6b65","identity":{"dev":"16777234","ino":"521754329","uid":"501","mode":"33152","size":"6204","mtimeNs":"1793572265036567875","ctimeNs":"1793572265036567875"}},"role":"actual-test-record"},{"relativePath":"source/launcher-settings-bundle-source-quality-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-bundle-source-quality-01.json","bytes":6772,"sha256":"82ab05dfedb27a5faab7b57685099c12146ada3bbd35a21d1f0bc4c545e643fd","identity":{"dev":"16777234","ino":"521754375","uid":"501","mode":"33152","size":"6772","mtimeNs":"1793572341299016504","ctimeNs":"1793572341299016504"}},"role":"source-quality-or-review"},{"relativePath":"source/launcher-settings-bundle-tables-source-review-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-bundle-tables-source-review-01.json","bytes":8990,"sha256":"950d1df57a4123df85d700bb4f015318852a1e8222271a0831cc5ba1bfd8fe1c","identity":{"dev":"16777234","ino":"521754390","uid":"501","mode":"33152","size":"8990","mtimeNs":"1793572407114533597","ctimeNs":"1793572407114533597"}},"role":"source-quality-or-review"},{"relativePath":"source/launcher-settings-bundle-source-commit-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-bundle-source-commit-01.json","bytes":3900,"sha256":"a30cb2b041f54226d6caaf37886b01bfb24ae6a96dba482da19d95b72f252118","identity":{"dev":"16777234","ino":"521754677","uid":"501","mode":"33152","size":"3900","mtimeNs":"1793572543373352351","ctimeNs":"1793572543373352351"}},"role":"source-commit-proof"},{"relativePath":"prepare/pin-launcher-table-child-inputs-02.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/pin-launcher-table-child-inputs-02.mjs","bytes":10569,"sha256":"02fa219eafc18d8376c0806e439b141e3e9d89aeb70f2d4e1c00267115496deb","identity":{"dev":"16777234","ino":"521755002","uid":"501","mode":"33188","size":"10569","mtimeNs":"1793573097895732284","ctimeNs":"1793573097895732284"}},"role":"unexecuted-registry-draft"},{"relativePath":"prepare/pin-launcher-table-child-inputs-failed-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/pin-launcher-table-child-inputs-failed-01.json","bytes":12631,"sha256":"a4b4364f2c6ea8ac079d6860c41feff5870e5d9970b477fefe9bab531e5507ef","identity":{"dev":"16777234","ino":"521755027","uid":"501","mode":"33188","size":"12631","mtimeNs":"1793573076602492009","ctimeNs":"1793573076602492009"}},"role":"agent-supplied-failure-record"},{"relativePath":"prepare/pin-launcher-table-child-inputs-03.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/pin-launcher-table-child-inputs-03.mjs","bytes":10015,"sha256":"c83298f6a85d501fa8cf1add0bc8be8c2b8bcb46e76dcaad2d3ce38cdd26c752","identity":{"dev":"16777234","ino":"521755146","uid":"501","mode":"33152","size":"10015","mtimeNs":"1793573336542462180","ctimeNs":"1793573336542462180"}},"role":"executed-metadata-registry-source"},{"relativePath":"build/launcher-table-child-build-driver-01.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-driver-01.mjs","bytes":30160,"sha256":"f6307f9bedfbbea81d908748fcb00fd27b01250b42c093d4772b652afb1e233d","identity":{"dev":"16777234","ino":"521756602","uid":"501","mode":"33152","size":"30160","mtimeNs":"1793574699565156489","ctimeNs":"1793574699565156489"}},"role":"unexecuted-source-draft"},{"relativePath":"build/launcher-table-child-build-driver-02.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-driver-02.mjs","bytes":31822,"sha256":"bfafb4bd52160a838e257170775c761faf70a86ae4b3ccd71318c676cde56bbe","identity":{"dev":"16777234","ino":"521756705","uid":"501","mode":"33152","size":"31822","mtimeNs":"1793574847970337636","ctimeNs":"1793574847970337636"}},"role":"unexecuted-source-draft"},{"relativePath":"build/launcher-table-child-build-driver-03.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-driver-03.mjs","bytes":32226,"sha256":"e9d955c6413c086d0ede863808cd8fbc51bc0be2c57658191b7ded377c147a0f","identity":{"dev":"16777234","ino":"521756769","uid":"501","mode":"33152","size":"32226","mtimeNs":"1793574952217785260","ctimeNs":"1793574952217785260"}},"role":"unexecuted-source-draft"},{"relativePath":"build/launcher-table-child-build-driver-04.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-driver-04.mjs","bytes":32626,"sha256":"99b72b05775855ac69455cd97d1b2b599484525d419eabb33f3e5ce22a5e428c","identity":{"dev":"16777234","ino":"521756836","uid":"501","mode":"33152","size":"32626","mtimeNs":"1793575047090317109","ctimeNs":"1793575047090317109"}},"role":"pre-build-refused-invocation-source"},{"relativePath":"build/launcher-table-child-build-driver-05.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-driver-05.mjs","bytes":33117,"sha256":"45d760e083d601ad12da451d844b0fc19b4d3653c36831b1bb358d0de41e9103","identity":{"dev":"16777234","ino":"521757002","uid":"501","mode":"33152","size":"33117","mtimeNs":"1793575265526649148","ctimeNs":"1793575265526649148"}},"role":"successful-profile-source"},{"relativePath":"build/launcher-table-child-build-config-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-config-01.json","bytes":14117,"sha256":"67ed8a0fd3e3d91e608008b3562d5e71c750c08d3b4ebdfd1465bcde53353e7b","identity":{"dev":"16777234","ino":"521756429","uid":"501","mode":"33152","size":"14117","mtimeNs":"1793574417758671938","ctimeNs":"1793574417758671938"}},"role":"build-config"},{"relativePath":"build/launcher-table-child-build-config-02.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-config-02.json","bytes":15233,"sha256":"50550cffc6b95f594600a593cb295198685c6c5fe45f8d5721d571fc0215b910","identity":{"dev":"16777234","ino":"521756992","uid":"501","mode":"33152","size":"15233","mtimeNs":"1793575254685899835","ctimeNs":"1793575254685899835"}},"role":"build-config"},{"relativePath":"build/launcher-table-child-build-launch-review-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-launch-review-01.json","bytes":7622,"sha256":"748000ae76b889d4280c4e4a26bc3823e52fa54caf652bc013175cc7456c2318","identity":{"dev":"16777234","ino":"521756819","uid":"501","mode":"33152","size":"7622","mtimeNs":"1793574992116424168","ctimeNs":"1793574992116424168"}},"role":"source-only-no-go-review"},{"relativePath":"build/launcher-table-child-build-launch-review-03.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-launch-review-03.json","bytes":5050,"sha256":"250540cd3a7837b77c38b5188f92106a6ce19a3d3dd6fa2f446b92e741696c01","identity":{"dev":"16777234","ino":"521756849","uid":"501","mode":"33152","size":"5050","mtimeNs":"1793575079228025059","ctimeNs":"1793575079228025059"}},"role":"source-only-no-go-review"},{"relativePath":"build/launcher-table-child-build-launch-review-04.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-launch-review-04.json","bytes":5236,"sha256":"83e7634e09e42bd7e79017f90ce78b038522b0b9e2c505ea22012bac635a220f","identity":{"dev":"16777234","ino":"521756905","uid":"501","mode":"33152","size":"5236","mtimeNs":"1793575146741198010","ctimeNs":"1793575146741198010"}},"role":"independent-review"},{"relativePath":"build/launcher-table-child-build-launch-review-05.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-launch-review-05.json","bytes":5416,"sha256":"6dc4d6d83b738a7ebe2b3fc47eaa91f64cd25fa4f22b73b0b231b9f569b46c19","identity":{"dev":"16777234","ino":"521757051","uid":"501","mode":"33152","size":"5416","mtimeNs":"1793575307743795257","ctimeNs":"1793575307743795257"}},"role":"independent-review"},{"relativePath":"build/launcher-table-child-build-post-review-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-post-review-01.json","bytes":7282,"sha256":"91d0c6b97df8f1abd2af75db8b4eace8245b8e66a209a83d1c13861b51cf8e77","identity":{"dev":"16777234","ino":"521758337","uid":"501","mode":"33152","size":"7282","mtimeNs":"1793575523975061166","ctimeNs":"1793575523975061166"}},"role":"independent-review"},{"relativePath":"build/launcher-table-child-build-root-go-04.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-root-go-04.json","bytes":4146,"sha256":"6ebff0f1068847333fbfcf3b58355d1e6d60b452b75320a25adfbe815bee83b8","identity":{"dev":"16777234","ino":"521756950","uid":"501","mode":"33152","size":"4146","mtimeNs":"1793575193410412601","ctimeNs":"1793575193410412601"}},"role":"root-custody-or-verification"},{"relativePath":"build/launcher-table-child-build-root-go-05.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-root-go-05.json","bytes":5361,"sha256":"abd12f6fbdf8779c17e2e30c7b6c2aff50b13d27f627a2429b152945a5de4c43","identity":{"dev":"16777234","ino":"521757090","uid":"501","mode":"33152","size":"5361","mtimeNs":"1793575335468464946","ctimeNs":"1793575335468464946"}},"role":"root-custody-or-verification"},{"relativePath":"build/launcher-table-child-build-environment-refusal-04.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-environment-refusal-04.json","bytes":3982,"sha256":"84aa6109b858bc29c1c10e5bff7b87ae64d300f3523aa8a7d8449977f54fd7dc","identity":{"dev":"16777234","ino":"521756977","uid":"501","mode":"33152","size":"3982","mtimeNs":"1793575241180549046","ctimeNs":"1793575241180549046"}},"role":"root-custody-or-verification"},{"relativePath":"build/verify-launcher-child-bundle-output-01.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/verify-launcher-child-bundle-output-01.mjs","bytes":17507,"sha256":"f799a0b75e4446509a2a5064b65dfe9c012550048f917ba70e95187de7f64344","identity":{"dev":"16777234","ino":"521758307","uid":"501","mode":"33152","size":"17507","mtimeNs":"1793575504704896841","ctimeNs":"1793575504704896841"}},"role":"root-custody-or-verification"},{"relativePath":"build/launcher-table-child-build-independent-output-check-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-independent-output-check-01.json","bytes":5410,"sha256":"45ac6cda6f13862f6f7dab082795229d321cfad3fc204e58dd7c6b66713d9580","identity":{"dev":"16777234","ino":"521758330","uid":"501","mode":"33152","size":"5410","mtimeNs":"1793575517310762202","ctimeNs":"1793575517310762202"}},"role":"independent-file-check-or-original-api"},{"relativePath":"build/launcher-table-child-build-actual-history-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-actual-history-01.json","bytes":3987,"sha256":"25e4e063f491bedba41a0c8e7fff222f266741361fe14412608516c91b5a1d1b","identity":{"dev":"16777234","ino":"521758329","uid":"501","mode":"33152","size":"3987","mtimeNs":"1793575517306712920","ctimeNs":"1793575517306712920"}},"role":"independent-file-check-or-original-api"},{"relativePath":"build/result.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-02.noindex/result.json","bytes":22207,"sha256":"4060d79633eb9bd08158bec8e72d39282370b5be5616a36e7a698215dceffea6","identity":{"dev":"16777234","ino":"521758252","uid":"501","mode":"33152","size":"22207","mtimeNs":"1793575340254390833","ctimeNs":"1793575340254390833"}},"role":"actual-static-build-result"},{"relativePath":"build/google-translate.diff","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-02.noindex/google-translate.diff","bytes":2428,"sha256":"38add506776d7f2b0772b6a7cb88521f2e17359afcee073faf8e2eaa7333f125","identity":{"dev":"16777234","ino":"521758235","uid":"501","mode":"33152","size":"2428","mtimeNs":"1793575339966734346","ctimeNs":"1793575339966734346"}},"role":"actual-byte-diff"},{"relativePath":"build/kaomoji-search.diff","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-02.noindex/kaomoji-search.diff","bytes":2424,"sha256":"6240d3188890d9d5f680b34887c52503ae1cb49d827b7b624b75a1fce4f7b036","identity":{"dev":"16777234","ino":"521758236","uid":"501","mode":"33152","size":"2424","mtimeNs":"1793575339975594442","ctimeNs":"1793575339975594442"}},"role":"actual-byte-diff"},{"relativePath":"build/can-i-use.diff","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-02.noindex/can-i-use.diff","bytes":2343,"sha256":"1840f77b8167a1e6630e7eca7eae16515957767c4fabb92904f638734497b85e","identity":{"dev":"16777234","ino":"521758237","uid":"501","mode":"33152","size":"2343","mtimeNs":"1793575339984954574","ctimeNs":"1793575339984954574"}},"role":"actual-byte-diff"},{"relativePath":"historical/controls-build-summary.json","source":{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-controls-mac-build/controls-build-summary.json","bytes":14602,"sha256":"da49e40cb4ce567b92f61b4d22ff66fec18003a24a034aa6b1a05f757f59aa8b","identity":{"dev":"16777234","ino":"520331568","uid":"501","mode":"33152","size":"14602","mtimeNs":"1793442343897775443","ctimeNs":"1793442343897775443"}},"role":"historical-baseline-data"},{"relativePath":"historical/bundled-child-comparison.json","source":{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-controls-mac-build/bundled-child-comparison.json","bytes":1823,"sha256":"d51dcf2382a8b89dd3513d53d0a7c6a35f6320c674402a0f995f9db4149f6c72","identity":{"dev":"16777234","ino":"520331570","uid":"501","mode":"33152","size":"1823","mtimeNs":"1793442343898466286","ctimeNs":"1793442343898466286"}},"role":"historical-baseline-data"},{"relativePath":"build/trusted-raycast-build.mjs","source":{"path":"/Users/taowang/projects/tockteam/scripts/trusted-raycast-build.mjs","bytes":5800,"sha256":"c000be359276a81f1bea91ffa20bb9fe5e2e3637333b338827a8b70c72a0468b","identity":{"dev":"16777234","ino":"234882328","uid":"501","mode":"33188","size":"5800","mtimeNs":"1790157451169572229","ctimeNs":"1790157451169572229"}},"role":"unmodified-build-helper-data"},{"relativePath":"build/trusted-raycast-can-i-use-aliases.mjs","source":{"path":"scripts/trusted-raycast-can-i-use-aliases.mjs","bytes":1120,"sha256":"15d1e5766c84d85f744fe2bc5d16b700b514c899df5dab0ab9dd3b4d3b72db83","identity":{"dev":"16777234","ino":"176496053","uid":"501","mode":"33188","size":"1120","mtimeNs":"1789243414204815514","ctimeNs":"1789243414204815514"}},"role":"unmodified-first-party-build-dependency-data"},{"relativePath":"build/trusted-raycast-artifact-admission.ts","source":{"path":"src/trusted-raycast-artifact-admission.ts","bytes":9626,"sha256":"7138044ad8a726ded76601351169caac1ab246c7986ea012ac586dce95b504b5","identity":{"dev":"16777234","ino":"176496125","uid":"501","mode":"33188","size":"9626","mtimeNs":"1792382137286792797","ctimeNs":"1792382137286792797"}},"role":"unmodified-first-party-build-dependency-data"},{"relativePath":"build/trusted-raycast-descriptors.ts","source":{"path":"src/trusted-raycast-descriptors.ts","bytes":2648,"sha256":"0cfd4354fa0bc95dc97321f3021bd11ba50f3dd304842879e23a0915d8868f0e","identity":{"dev":"16777234","ino":"176496152","uid":"501","mode":"33188","size":"2648","mtimeNs":"1789243414216529479","ctimeNs":"1789243414216529479"}},"role":"unmodified-first-party-build-dependency-data"},{"relativePath":"build/saved-menu-full-setup-failure.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-failure.mjs","bytes":2013,"sha256":"491fd9f27e73c3afee367ab1d60196a1897381892af0cb144b1276a8ac8dc1f2","identity":{"dev":"16777234","ino":"521632504","uid":"501","mode":"33152","size":"2013","mtimeNs":"1793564518407517687","ctimeNs":"1793564518407517687"}},"role":"unmodified-bounded-error-helper-data"},{"relativePath":"prepare/saved-menu-snapshot-custody-prepare.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs","bytes":12476,"sha256":"ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b","identity":{"dev":"16777234","ino":"521498467","uid":"501","mode":"33188","size":"12476","mtimeNs":"1793488642937336115","ctimeNs":"1793488642937336115"}},"role":"unmodified-bounded-reader-data"},{"relativePath":"prepare/launcher-table-child-input-registry-history-01.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-input-registry-history-01.json","bytes":4345,"sha256":"dffed0dfc44c114a30e2cf932774e6b2243aeadd3ee327a1dffffcc2bbb78cc6","identity":{"dev":"16777234","ino":"521758552","uid":"501","mode":"33152","size":"4345","mtimeNs":"1793575730263081877","ctimeNs":"1793575730263081877"}},"role":"metadata-registry-original-returns"},{"relativePath":"build/launcher-table-child-build-environment-probe-05.mjs","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-environment-probe-05.mjs","bytes":825,"sha256":"98ec6ecb001448b9094f0e2e3e258ece8c44fac096a6ff984c7cfe044190e754","identity":{"dev":"16777234","ino":"521758553","uid":"501","mode":"33152","size":"825","mtimeNs":"1793575730267596840","ctimeNs":"1793575730267596840"}},"role":"metadata-only-environment-probe-source"},{"relativePath":"source/launcher-settings-key-bundle-test-draft-01.ts","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-key-bundle-test-draft-01.ts","bytes":2371,"sha256":"0138d7605c606d927076178d573a5bdf599efbd59057b275f1b6ca0164c21ce8","identity":{"dev":"16777234","ino":"521754111","uid":"501","mode":"33188","size":"2371","mtimeNs":"1793571942034324014","ctimeNs":"1793571942034324014"}},"role":"unexecuted-agent-test-draft"},{"relativePath":"source/launcher-settings-key-bundle-before-newline-correction-01.ts","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-settings-key-bundle-before-newline-correction-01.ts","bytes":2468,"sha256":"816a1daa7975358b485f5ed6af3459c176792c2e547f686ec3db6f2c65c352e7","identity":{"dev":"16777234","ino":"521754176","uid":"501","mode":"33152","size":"2468","mtimeNs":"1793572011082972748","ctimeNs":"1793572011082972748"}},"role":"historical-misnamed-unchanged-test-copy"}]
const registryPin={"name":"index.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-inputs-01.noindex/index.json","bytes":18600,"sha256":"c21a2eb66d42771b2d82ba1adfe898ee5d2b253a3c38b8e3db266bf903503ab6","identity":{"dev":"16777234","ino":"521755217","uid":"501","mode":"33152","size":"18600","mtimeNs":"1793573382640307402","ctimeNs":"1793573382640307402"}}
const postPin={"name":"launcher-table-child-build-independent-output-check-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-independent-output-check-01.json","bytes":5410,"sha256":"45ac6cda6f13862f6f7dab082795229d321cfad3fc204e58dd7c6b66713d9580","identity":{"dev":"16777234","ino":"521758330","uid":"501","mode":"33152","size":"5410","mtimeNs":"1793575517310762202","ctimeNs":"1793575517310762202"}}
const resultPin={"name":"result.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-02.noindex/result.json","bytes":22207,"sha256":"4060d79633eb9bd08158bec8e72d39282370b5be5616a36e7a698215dceffea6","identity":{"dev":"16777234","ino":"521758252","uid":"501","mode":"33152","size":"22207","mtimeNs":"1793575340254390833","ctimeNs":"1793575340254390833"}}
const failureHelper={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-failure.mjs","bytes":2013,"sha256":"491fd9f27e73c3afee367ab1d60196a1897381892af0cb144b1276a8ac8dc1f2","identity":{"dev":"16777234","ino":"521632504","uid":"501","mode":"33152","size":"2013","mtimeNs":"1793564518407517687","ctimeNs":"1793564518407517687"}}
function verify(pin,retain=true){const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
verify(failureHelper)
const {describeFullSetupFailure}=await import(pathToFileURL(failureHelper.path).href)
function git(args){return execFileSync('/usr/bin/git',args,{cwd:repo,maxBuffer:65536,timeout:10000})}
function absent(path){assert.throws(()=>lstatSync(path),{code:'ENOENT'})}
const directoryPins=new Map(),written=[]
let root
function rootGuard(){
 assert.deepEqual(directoryPin(dirname(archive)),parent)
 assert.deepEqual(directoryPin(archive,true),root)
 for(const[path,pin]of directoryPins)assert.deepEqual(directoryPin(path,true),pin)
}
function relativeName(value){
 assert.equal(typeof value,'string');assert.ok(value.length>0&&value.length<=240)
 assert.match(value,/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)?$/u)
 assert.ok(!value.split('/').some(part=>part==='.'||part==='..'))
 return value
}
function save(relativePath,bytes){
 relativeName(relativePath);assert.ok(Buffer.isBuffer(bytes)&&bytes.length<=65536)
 rootGuard()
 const path=join(archive,relativePath);absent(path)
 const fd=openSync(path,'wx',0o600),errors=[];let identity
 try{writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0]
 if(errors.length>1)throw new AggregateError(errors,'Archive write and close failed',{cause:errors[0]})
 const f=checkedFile(path,65536);assert.ok(f.content.equals(bytes));assert.deepEqual(f.identity,identity)
 rootGuard()
 const saved={relativePath,path,bytes:f.bytes,sha256:f.sha256,identity}
 written.push(saved);return saved
}
function names(path,max){
 const directory=opendirSync(path,{bufferSize:1}),values=[],errors=[]
 try{for(;;){const entry=directory.readSync();if(entry===null)break;assert.ok(values.length<max);assert.ok(!entry.isSymbolicLink());values.push(entry.name)}}catch(error){errors.push(error)}
 try{directory.closeSync()}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0]
 if(errors.length>1)throw new AggregateError(errors,'Archive directory read and close failed',{cause:errors[0]})
 return values.sort()
}
try{
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
 assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
 absent(archive)
 const registry=JSON.parse(verify(registryPin).content.toString('utf8'))
 entries.push({relativePath:'inputs/index.json',source:registryPin,role:'frozen-input-index'})
 for(const part of registry.source.parts)entries.push({relativePath:'inputs/'+part.name,source:part,role:'frozen-source-pin-part'})
 const post=JSON.parse(verify(postPin).content.toString('utf8'))
 for(const file of post.metadataLeaves)entries.push({relativePath:'build/'+basename(file.path),source:file,role:'actual-per-child-result'})
 const self=checkedFile(process.argv[1],65536)
 entries.push({relativePath:'prepare/'+basename(process.argv[1]),source:{path:process.argv[1],bytes:self.bytes,sha256:self.sha256,identity:self.identity},role:'metadata-only-archive-program-data'})
 assert.ok(entries.length<=128)
 assert.equal(new Set(entries.map(row=>relativeName(row.relativePath))).size,entries.length)
 let sourceBytes=0
 for(const row of entries){const file=verify(row.source);sourceBytes+=file.bytes;assert.ok(sourceBytes<=4*1024*1024)}
 const report=verify(entries.find(row=>row.relativePath==='report.md').source).content.toString('utf8')
 const links=[...report.matchAll(/\]\(([^)]+)\)/gu)].map(row=>row[1])
 assert.equal(links.length,6)
 for(const link of links)assert.ok(entries.some(row=>row.relativePath===link),'Report target missing: '+link)
 const result=JSON.parse(verify(resultPin).content.toString('utf8'))
 assert.equal(result.complete,true)
 const folders=[...new Set(entries.map(row=>row.relativePath.includes('/')?row.relativePath.split('/')[0]:null).filter(Boolean))].sort()
 assert.deepEqual(directoryPin(dirname(archive)),parent);absent(archive)
 mkdirSync(archive,{mode:0o700});root=directoryPin(archive,true)
 for(const name of folders){const path=join(archive,name);mkdirSync(path,{mode:0o700});directoryPins.set(path,directoryPin(path,true))}
 const copies=[]
 for(const row of entries){
  const file=verify(row.source)
  const saved=save(row.relativePath,file.content)
  assert.equal(saved.bytes,row.source.bytes);assert.equal(saved.sha256,row.source.sha256)
  copies.push({relativePath:row.relativePath,role:row.role,source:row.source,archived:saved})
 }
 const custody=[]
 for(let start=0;start<copies.length;start+=16){
  const name='custody-'+String(custody.length+1).padStart(3,'0')+'.json'
  custody.push(save(name,Buffer.from(JSON.stringify({schemaVersion:1,sourceHead:head,firstIndex:start,rows:copies.slice(start,start+16)},null,2)+'\n')))
 }
 const manifest=save('manifest.json',Buffer.from(JSON.stringify({
  schemaVersion:1,kind:'finite-static-child-bundle-evidence',sourceHead:head,issue:'tockteam-qwzg.10.5.12.3',
  selectedReport:'report.md',root,sourceInputRegistry:registryPin,
  files:copies.map(row=>({path:row.relativePath,role:row.role,bytes:row.archived.bytes,sha256:row.archived.sha256})),
  custodyParts:custody.map(row=>({path:row.relativePath,bytes:row.bytes,sha256:row.sha256})),
  actualBuild:{profiles:1,children:3,totalSavedBytes:5558,sourceFiles:793,sourceBytes:18013760,
   result:'build/result.json',requiredSettingsRetained:true,unusedTablesRemoved:true},
  history:{earlierEnvironmentRefusalSpentNoBuild:true,priorInvocationNotReplayed:true,
   sourceOnlyLifecycleFindingsResolvedBeforeCompiler:3,
   originalAgentRegistryFailureRecordNotIndependentlyApiOriginAuthenticated:true,
   historicalMisnamedTestCopyIsByteEqualToFinalPrimaryTest:true},
  limits:{normalRetainedMetadataFileBytes:65536,files:160,depth:2,aggregateBytes:4*1024*1024,
   capturedScriptsAreDataNotReplayEntryPoints:true,generatedExtensionExecuted:false,
   packageOutputsRemainPrivateAndAreNotRepublished:true,fullTreeOrStageAudit:false,
   dynamicDependencyClosure:false,packageOriginAuthenticated:false,latencyMeasured:false,fullGoalComplete:false},
  reportLinkTargetsVerified:links
 },null,2)+'\n'))
 const checksumRows=[...written].sort((a,b)=>a.relativePath.localeCompare(b.relativePath))
 const checksums=save('SHA256SUMS',Buffer.from(checksumRows.map(row=>row.sha256+'  '+row.relativePath+'\n').join('')))
 for(const row of entries)verify(row.source)
 for(const row of written){const f=checkedFile(row.path,65536);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}
 rootGuard()
 const rootNames=[...folders,...written.filter(row=>!row.relativePath.includes('/')).map(row=>row.relativePath)].sort()
 assert.deepEqual(names(archive,160),rootNames)
 for(const folder of folders)assert.deepEqual(names(join(archive,folder),128),written.filter(row=>row.relativePath.startsWith(folder+'/')).map(row=>row.relativePath.slice(folder.length+1)).sort())
 const status=git(['status','--porcelain=v1','-z','--untracked-files=all']).toString('utf8').split('\0').filter(Boolean)
 assert.ok(status.every(row=>row.startsWith('?? ')),'Unexpected non-owned tracked change')
 assert.deepEqual(status.map(row=>row.slice(3)).sort(),written.map(row=>relativeRoot+'/'+row.relativePath).sort())
 const receipt=saveNew('launcher-child-bundle-tables-archive-receipt-01.json',JSON.stringify({
  schemaVersion:1,sourceHead:head,archive,root,payloadFiles:copies.length,totalFiles:written.length,
  payloadBytes:sourceBytes,totalBytes:written.reduce((sum,row)=>sum+row.bytes,0),
  sourcePinsMatchedBeforeAndAfter:true,allReadbacksMatched:true,onlyExpectedNewGitPaths:true,
  reportLinkTargetsMatched:true,manifest,checksums,custodyParts:custody,
  files:written,sourceEntries:entries.map(row=>({relativePath:row.relativePath,sha256:row.source.sha256})),
  scriptsCapturedAsDataOnly:true,noCompilerOrExtensionImported:true,fullGoalComplete:false
 },null,2)+'\n')
 console.log(JSON.stringify({receipt,archive,root,payloadFiles:copies.length,totalFiles:written.length,
  totalBytes:written.reduce((sum,row)=>sum+row.bytes,0),manifest,checksums,metadataOnly:true,gitPathsOnlyOwned:true}))
}catch(error){
 console.log(JSON.stringify({metadataArchiveFailed:true,preservedAllCreatedFiles:true,diagnostic:describeFullSetupFailure(error)}))
 process.exitCode=1
}
