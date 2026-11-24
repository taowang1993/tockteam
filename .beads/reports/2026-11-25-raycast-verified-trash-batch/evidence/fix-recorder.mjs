import assert from 'node:assert/strict'
import fs from 'node:fs'
import {hash} from 'node:crypto'
import {join,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
const dir=import.meta.dirname,source="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/trash-search-recovery.noindex-cnBJ6y/remaining-three.noindex-JZ2bkQ/background-return.noindex-RHtHvZ/batch-method-candidate/continuation-generator/generated-bound",failed="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/run-verify-immutable-trash-summary-before-bUXxlZ",read=p=>fs.readFileSync(p),sha=b=>hash('sha256',b)
function checked(path,expected){const bytes=read(path);assert.equal(sha(bytes),expected);return bytes.toString()}
function once(s,before,after){assert.equal(s.split(before).length,2);return s.replace(before,()=>after)}
function write(name,bytes){fs.writeFileSync(join(dir,name),bytes,{flag:'wx',mode:0o600,flush:true})}
const old='outcome.originalBackgroundRestoration.batchDispatchClaimed = existsSync(join(originSupportPath, BATCH_CLAIM))'
const corrected='outcome.originalBackgroundRestoration = { ...outcome.originalBackgroundRestoration, batchDispatchClaimed: existsSync(join(originSupportPath, BATCH_CLAIM)) }'
const generator=checked(join(source,'..','generate-background-batch.mjs'),'3bc30c808fb6ee5f21ec87854038216df3421fbeddb3e56a361f260e8128c7b7')
const inherited=checked("/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/trash-search-recovery.noindex-cnBJ6y/remaining-three.noindex-JZ2bkQ/batch-command-search.noindex-i3NYQutz/run-batch.mjs",'a7027d7569a2b0c037ba0cc5d29f7f94ed325bc5fe49544d5fd9139575d8cf19')
const contract=checked(join(source,'fixture','background-recovery-contract.mjs'),'389f2d23fb6d6a8155a7eef9649982d33cd4709973c6d9da1624b866ced37250')
write('background-recovery-contract.mjs',contract)
write('generate-background-batch.mjs',once(once(generator,old,corrected),"export const WORK = join(ROOT, 'background-return.noindex-RHtHvZ', 'batch-method-candidate', 'continuation-generator')","export const WORK = dirname(fileURLToPath(import.meta.url))"))
write('run-batch.mjs',once(inherited,old,corrected))
const {createSyntheticOutput}=await import(pathToFileURL(join(dir,'generate-background-batch.mjs')))
createSyntheticOutput(join(dir,'simulation'))
const s=JSON.parse(read(join(failed,'session.json')))
assert.deepEqual(s.terminal,{code:1,signal:null});assert.ok(s.homePreserved&&s.ownedGroupRetired);assert.deepEqual(s.remaining,[])
assert.ok(!s.stopReason&&!s.cleanupError&&!s.securityAtEnd)
const target=join(failed,'tmp');assert.equal(s.privateTmp,target);assert.equal(fs.realpathSync(target),target)
const stat=fs.lstatSync(target);assert.ok(stat.isDirectory()&&stat.uid===process.getuid());assert.deepEqual(fs.readdirSync(target),[])
fs.rmdirSync(target);write('first-test-cleanup.json',JSON.stringify({session:join(failed,'session.json'),sha256:sha(read(join(failed,'session.json'))),initial:s.terminal,allActorsRetired:s.ownedGroupRetired,privateTmpRemovedSeparately:true})+'\n')
console.log(JSON.stringify({changed:'create a fresh result with the dispatch flag',syntheticHost:join(dir,'simulation','host/run-background-trash-batch-continuation.mjs')}))
