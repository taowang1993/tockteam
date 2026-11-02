import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dirname } from 'node:path'
import { createRefreshMetadataDigest } from './launcher-staged-refresh-metadata-01.mjs'
const targets=[".stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js",".stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js.map",".stage/dsh-runtime/node_modules/@tockteam/skins/dist/client.js",".stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/runtime.js"]
const parents=[...new Set(targets.map(dirname))]
// These numeric strings are synthetic fixture metadata; no paths are inspected.
const paths=['.stage',...parents,...targets,'.stage/unrelated.bin']
const before=paths.map((path,i)=>({path,identity:{dev:'1',ino:String(100+i),uid:'501',mode:(path==='.stage'||parents.includes(path))?'16877':'33188',size:'128',mtimeNs:'7',ctimeNs:'8'}}))
const clone=value=>JSON.parse(JSON.stringify(value))
function measured(rows){const d=createRefreshMetadataDigest({targets,expectedEntries:rows.length});for(const row of rows)d.consume(row.path,row.identity);return d.finish()}
test('physical comparison permits the four replacement identities and three parent timestamps',()=>{
 const after=clone(before)
 for(const row of after)if(targets.includes(row.path)){row.identity.ino='999';row.identity.size='256';row.identity.mtimeNs='11';row.identity.ctimeNs='12'}else if(parents.includes(row.path)){row.identity.mtimeNs='55';row.identity.ctimeNs='56'}
 assert.equal(measured(after).sha256,measured(before).sha256)
})
