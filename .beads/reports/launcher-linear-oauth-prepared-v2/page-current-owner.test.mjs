import assert from 'node:assert/strict'
import {createHash, randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createServer, request} from 'node:http'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
const file=new URL('./manager-one-attempt.test.mjs',import.meta.url)
const source=readFileSync(file,'utf8')
assert.equal(createHash('sha256').update(source).digest('hex'),process.env.SOURCE_RUNNER_SHA)
const begin=source.indexOf('function pageForAuthorization() {')
const end=source.indexOf('\nfunction findNodes(',begin)
assert.ok(begin>=0&&end>begin)
const factory=runInNewContext('('+source.slice(begin,end).trim()+')',{assert,randomBytes,createServer,process:{stderr:{write(){}}}},{timeout:1000})
const fake='https://linear.app/oauth/authorize?offline-one-use-test=1'
function get(url){return new Promise((resolve,reject)=>{const req=request(url,{method:'GET'},res=>{res.resume();res.once('end',()=>resolve({status:res.statusCode,location:res.headers.location}))});const timer=setTimeout(()=>req.destroy(Error('Owned page request timed out')),2000);req.once('close',()=>clearTimeout(timer));req.once('error',reject);req.end()})}
async function ownedPage(t,current){const page=factory();t.after(()=>page.close());page.address=await page.listen();page.present(fake,current);return{page,first:page.address,continue:page.address.replace('/authorize/','/continue/')}}
test('a one-use local page redirects only while its original owner is current',{timeout:5000},async t=>{let current=true;const p=await ownedPage(t,()=>current);assert.equal((await get(p.first)).status,200);current=false;const blocked=await get(p.continue);assert.equal(blocked.status,410);assert.equal(blocked.location,undefined)})
test('explicit invalidation fences the page before child shutdown',{timeout:5000},async t=>{const p=await ownedPage(t,()=>true);assert.equal((await get(p.first)).status,200);assert.equal(typeof p.page.invalidate,'function');p.page.invalidate();const blocked=await get(p.continue);assert.equal(blocked.status,410);assert.equal(blocked.location,undefined)})
test('a current owner retains the one-use redirect and the second request is refused',{timeout:5000},async t=>{const p=await ownedPage(t,()=>true);assert.equal((await get(p.first)).status,200);const redirect=await get(p.continue);assert.equal(redirect.status,303);assert.equal(redirect.location,fake);assert.equal((await get(p.continue)).status,410)})
