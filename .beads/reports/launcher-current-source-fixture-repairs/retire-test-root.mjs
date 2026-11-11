import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const stage = dirname(process.argv[1])
const [name, receiptPath, receiptHash, ...extra] = process.argv.slice(2)
assert.equal(extra.length, 0)
assert.match(name, /^[a-z0-9-]+$/u)
const bytes = readFileSync(receiptPath)
assert.equal(hash('sha256', bytes), receiptHash)
const receipt = JSON.parse(bytes), root = receipt.temporary
assert.match(root, /^\/private\/var\/tmp\/tt-root\.noindex-[A-Za-z0-9]{6}$/u)
assert.equal(realpathSync(root), root)
assert.equal(receipt.terminal.signal, null)
assert.equal(receipt.error, null)
assert.equal(receipt.retired, false)
assert.equal(receipt.ownedChildRetired, true)
assert.deepEqual(receipt.remaining, [])
assert.deepEqual(receipt.unowned, [])
assert.deepEqual(readdirSync(root).sort(), receipt.residue)
const initial = lstatSync(root, { bigint: true })
const uid = BigInt(process.getuid())
assert.ok(initial.isDirectory() && initial.uid === uid && (initial.mode & 0o777n) === 0o700n)
const expected = receipt.temporaryIdentity
assert.ok(expected)
for (const key of ['dev','ino','uid','gid','mode']) assert.equal(initial[key], BigInt(expected[key]), key)

const end = BigInt(Date.parse(receipt.endedAt) + 50) * 1_000_000n
const inventory = [], links = new Map()
const visit = (path) => {
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.dev === initial.dev && stat.uid === uid && stat.ctimeNs <= end, path)
  inventory.push([path.slice(root.length), String(stat.ino), String(stat.mode), String(stat.ctimeNs)])
  if (stat.isDirectory()) for (const child of readdirSync(path).sort()) visit(join(path, child))
  if (stat.isFile() && stat.nlink > 1n) {
    const entry = links.get(stat.ino) ?? {count:0n, nlink:stat.nlink}
    assert.equal(entry.nlink,stat.nlink)
    entry.count++
    links.set(stat.ino,entry)
  }
}
visit(root)
for (const entry of links.values()) assert.equal(entry.count,entry.nlink,'A regular file has a link outside the owned root')
const census = execFileSync('/bin/ps', ['-ww','-axo','pid=,ppid=,pgid=,lstart=,command='], { encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024 })
const actors = new Set(receipt.observed.map(row => row.pid + ':' + row.birth))
for (const line of census.split('\n')) {
  const row = line.match(/^\s*(\d+)\s+\d+\s+\d+\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
  if (!row) continue
  assert.ok(!actors.has(row[1]+':'+row[2])&&!row[3].includes(root), 'A test process is still present')
}
assert.deepEqual(readdirSync(root).sort(), receipt.residue)
const before = lstatSync(root, { bigint:true })
for (const key of ['dev','ino','uid','gid','mode','birthtimeNs','ctimeNs']) assert.equal(before[key],initial[key],key)
const manifest = JSON.stringify(inventory) + '\n'
writeFileSync(join(stage,name+'-temporary-inventory.json'),manifest,{flag:'wx',mode:0o600,flush:true})
rmSync(root,{recursive:true})
assert.equal(existsSync(root),false)
const report = {root,identity:expected,retired:true,entries:inventory.length,initialResidue:receipt.residue.length,observedAbsent:actors.size,inventorySha:hash('sha256',manifest),parentReceipt:receiptHash}
writeFileSync(join(stage,name+'-retirement.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600,flush:true})
console.log(JSON.stringify(report))
