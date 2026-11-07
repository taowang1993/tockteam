import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
const hash=b=>createHash('sha256').update(b).digest('hex')
const [scopePath,scopeSha]=process.argv.slice(2)
assert.equal(process.execPath,'/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node')
assert.equal(process.version,'v24.20.0')
const stat=fs.lstatSync(scopePath)
assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.size<=65536)
assert.equal(fs.realpathSync(scopePath),scopePath)
const bytes=fs.readFileSync(scopePath);assert.equal(hash(bytes),scopeSha)
const scope=JSON.parse(bytes)
assert.equal(scope.schema,'raycast-packaged-storage-launch/v1');assert.deepEqual({...process.env},scope.environment)
for(const pin of scope.codePins){const stat=fs.lstatSync(pin.path,{bigint:true});assert.equal(fs.realpathSync(pin.path),pin.path);assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.size===BigInt(pin.bytes));for(const key of ['dev','ino','uid','mode','size','mtimeNs','ctimeNs'])assert.equal(String(stat[key]),pin.identity[key]);assert.equal(fingerprintMacBundleFile(pin.path).sha256,pin.sha256);const after=fs.lstatSync(pin.path,{bigint:true});for(const key of ['dev','ino','uid','mode','size','mtimeNs','ctimeNs'])assert.equal(String(after[key]),pin.identity[key])}
process.argv=[process.execPath,scope.proofModule.path,...scope.appArgs]
await import(pathToFileURL(scope.proofModule.path).href)
