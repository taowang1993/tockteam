import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { hasOwnedChildRetired, spawnOwnedChild, stopOwnedChild } from '../src/user-raycast-process.ts'

const controls = resolve('scripts/user-raycast-controlled-runtime.cjs')

test('approved HTTP fixtures reach a captured Undici caller without enabling other network calls', async t => {
  const { root, probe } = fixture(t, 'tockteam-raycast-http-controls-')
  const journal = join(root, 'journal.jsonl')
  const httpResponses = [{ url: 'https://fixture.invalid/result?q=hello', body: '{"translated":"你好"}', contentType: 'application/json', ignoreToken: true }]
  const code = `const originalFetch=globalThis.fetch;require(${JSON.stringify(controls)}).installControlledRuntime(${JSON.stringify({ journal, httpResponses })});(async()=>{const response=await originalFetch('https://fixture.invalid/result?q=hello&tk=123.456');const body=await response.json();let refused=0;for(const url of ['https://fixture.invalid/result?q=other&tk=123.456','https://elsewhere.invalid/result?q=hello&tk=123.456','https://fixture.invalid/result?q=hello&tk=invalid','https://fixture.invalid/result?q=hello','https://fixture.invalid/result?q=hello&tk=1.2&tk=3.4','https://fixture.invalid/result?q=hello&extra=1&tk=123.456'])try{await originalFetch(url)}catch{refused++}try{await originalFetch('https://fixture.invalid/result?q=hello&tk=123.456',{method:'POST',body:'fixture'})}catch{refused++}console.log(JSON.stringify({status:response.status,body,refused}));})()`
  const result = await probe(['-e', code])
  assert.deepEqual(result, { status: 200, body: { translated: '你好' }, refused: 7 })
  const calls = readFileSync(journal, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  assert.equal(calls.filter(call => call.kind === 'network' && call.method === 'undici.dispatch' && call.allowed).length, 1)
  assert.equal(calls.some(call => call.method === 'Socket.connect'), false)
})

test('a declared token prefix is exact and is never a wildcard for other request data', async t => {
  const { root, probe } = fixture(t, 'tockteam-raycast-token-controls-')
  const journal = join(root, 'journal.jsonl')
  const httpResponses = [{ url: 'https://fixture.invalid/result?q=hello', body: 'Fixture Response', contentType: 'text/plain', ignoreToken: true, tokenPrefix: 'hello104101108108111' }]
  const code = `const originalFetch=globalThis.fetch;require(${JSON.stringify(controls)}).installControlledRuntime(${JSON.stringify({ journal, httpResponses })});(async()=>{const body=await(await originalFetch('https://fixture.invalid/result?q=hello&tk=hello104101108108111.123')).text();let refused=false;try{await originalFetch('https://fixture.invalid/result?q=hello&tk=other.123')}catch{refused=true}console.log(JSON.stringify({body,refused}));})()`
  assert.deepEqual(await probe(['-e', code]), { body: 'Fixture Response', refused: true })
})

function fixture(t: TestContext, prefix = 'tockteam-raycast-controls-') {
  const root = mkdtempSync(join(tmpdir(), prefix)), children: ChildProcess[] = []
  t.after(() => {
    for (const child of children) {
      assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'The original probe must retire before fixture cleanup')
      t.diagnostic(`Retired owned runtime fixture child: ${child.pid}`)
    }
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed owned runtime fixture root: ${basename(root)}`)
  })
  async function probe(args: string[]): Promise<any> {
    const child = spawnOwnedChild(process.execPath, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    children.push(child)
    let stdout = '', stderr = '', timer: ReturnType<typeof setTimeout> | undefined
    const completed = new Promise<void>((resolve, reject) => {
      child.stdout.on('data', chunk => { if (stdout.length + chunk.length > 65536) reject(Error('Probe output limit')); else stdout += chunk })
      child.stderr.on('data', chunk => { if (stderr.length + chunk.length > 65536) reject(Error('Probe diagnostics limit')); else stderr += chunk })
      child.once('error', reject)
      child.once('close', code => code === 0 ? resolve() : reject(Error(`Probe failed (${code}): ${stderr}`)))
      timer = setTimeout(() => reject(Error('Probe deadline')), 5000)
    })
    try { await completed; return JSON.parse(stdout) }
    finally {
      clearTimeout(timer)
      await stopOwnedChild(child, 250, true)
    }
  }
  return { root, probe }
}

test('controlled command process calls cannot execute a program', async t => {
  const { root, probe } = fixture(t)
  const marker = join(root, 'should-not-run'), journal = join(root, 'journal.jsonl'), preload = join(root, 'preload.cjs')
  writeFileSync(preload, `require(${JSON.stringify(controls)}).installControlledRuntime(${JSON.stringify({ journal, processes: [] })})`)
  const code = `const {execFileSync}=require('node:child_process');let refused=false;try{execFileSync(process.execPath,['-e',${JSON.stringify(`require('node:fs').writeFileSync(${JSON.stringify(marker)},'executed')`)}])}catch(error){refused=/Controlled process/.test(error.message)};console.log(JSON.stringify({pid:process.pid,refused}))`
  const result = await probe(['--require', preload, '-e', code])
  assert.equal(result.refused, true, 'Direct process execution must be refused before a command loads')
  assert.equal(existsSync(marker), false)
  const calls = readFileSync(journal, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  assert.equal(calls[0].kind, 'process')
  assert.equal(calls[0].allowed, false)
})

test('controlled process results reach callback and promisified ESM callers without spawning', async t => {
  const { root, probe } = fixture(t)
  const journal = join(root, 'journal.jsonl'), preload = join(root, 'preload.cjs')
  const processes = [{ method: 'execFile', file: 'fixture-process-list', args: ['--rows'], stdout: '900001 1 0.0 64 FixtureProcess\n' }]
  writeFileSync(preload, `require(${JSON.stringify(controls)}).installControlledRuntime(${JSON.stringify({ journal, processes })})`)
  const code = `import {execFile} from 'node:child_process';import{promisify}from'node:util';
const callback=await new Promise((resolve,reject)=>execFile('fixture-process-list',['--rows'],{encoding:'utf8'},(error,stdout)=>error?reject(error):resolve(stdout)));
const promised=await promisify(execFile)('fixture-process-list',['--rows']);
let refused=false;try{execFile('fixture-process-list',['--other'])}catch(error){refused=/Controlled process/.test(error.message)}
console.log(JSON.stringify({pid:process.pid,callback,promised,refused}));`
  const result = await probe(['--require', preload, '--input-type=module', '-e', code])
  assert.equal(result.callback, processes[0]!.stdout)
  assert.equal(result.promised.stdout, processes[0]!.stdout)
  assert.equal(result.refused, true)
})

test('controlled network calls cannot reach even a local test server', async t => {
  const { root, probe } = fixture(t)
  let requests = 0
  const server = createServer((_request, response) => { requests++; response.end('Owned Test Response') })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const preload = join(root, 'preload.cjs'), journal = join(root, 'journal.jsonl')
  writeFileSync(preload, `require(${JSON.stringify(controls)}).installControlledRuntime(${JSON.stringify({ journal, processes: [] })})`)
  const code = `let refused=false;try{await fetch(${JSON.stringify(`http://127.0.0.1:${address.port}/owned`)})}catch(error){refused=/Controlled network/.test(error.message)};console.log(JSON.stringify({pid:process.pid,refused}))`
  const result = await probe(['--require', preload, '--input-type=module', '-e', code])
  assert.equal(result.refused, true)
  assert.equal(requests, 0)
})

test('fixed responses support synchronous commands and streamed helper output', async t => {
  const { root, probe } = fixture(t)
  const journal = join(root, 'journal.jsonl'), preload = join(root, 'preload.cjs')
  const methods = ['execSync', 'execFileSync', 'exec', 'spawn', 'spawnSync']
  const processes = methods.map(method => ({ method, file: 'fixture-only', args: method.includes('File') || method.startsWith('spawn') ? ['data'] : [], stdout: 'Synthetic Output\n' }))
  writeFileSync(preload, `require(${JSON.stringify(controls)}).installControlledRuntime(${JSON.stringify({ journal, processes })})`)
  const code = `const cp=require('node:child_process'),{promisify}=require('node:util');(async()=>{
const sync=cp.execSync('fixture-only',{encoding:'utf8'}),buffer=cp.execFileSync('fixture-only',['data']);
const shell=await promisify(cp.exec)('fixture-only');const child=cp.spawn('fixture-only',['data']);let stream='';child.stdout.on('data',chunk=>stream+=chunk);await new Promise(resolve=>child.on('close',resolve));
const spawned=cp.spawnSync('fixture-only',['data'],{encoding:'utf8'});console.log(JSON.stringify({pid:process.pid,sync,buffer:buffer.toString(),shell,stream,spawned}));})()`
  const result = await probe(['--require', preload, '-e', code])
  for (const field of ['sync', 'buffer', 'stream']) assert.equal(result[field], 'Synthetic Output\n')
  assert.equal(result.shell.stdout, 'Synthetic Output\n')
  assert.equal(result.spawned.stdout, 'Synthetic Output\n')
  assert.equal(result.spawned.status, 0)
  assert.equal(result.spawned.pid, undefined, 'Synthetic responses must not claim a real child PID')
})

test('direct builtin network, process and native entrypoints refuse effects and keep a bounded journal', async t => {
  const { root, probe } = fixture(t)
  const journal = join(root, 'journal.jsonl'), preload = join(root, 'preload.cjs')
  writeFileSync(preload, `require(${JSON.stringify(controls)}).installControlledRuntime(${JSON.stringify({ journal, processes: [] })})`)
  const code = `const cp=require('node:child_process'),checks=[];
for(const name of ['exec','execSync','execFile','execFileSync','spawn','spawnSync','fork']){try{cp[name]('fixture-not-a-program')}catch(error){checks.push(/Controlled process/.test(error.message))}}
for(const [name,method,args]of [['http','request',['invalid:']],['https','get',['invalid:']],['http2','connect',['invalid:']],['net','connect',[{port:-1}]],['tls','connect',[{port:-1}]],['dgram','createSocket',['invalid']],['dns','lookup',['127.0.0.1',()=>{}]]]){try{require('node:'+name)[method](...args)}catch(error){checks.push(/Controlled network/.test(error.message))}}
try{new cp.ChildProcess().spawn({})}catch(error){checks.push(/Controlled process/.test(error.message))}
try{process.kill(process.pid,0)}catch(error){checks.push(/Controlled process/.test(error.message))}
try{new(require('node:worker_threads').Worker)('not-a-real-file')}catch(error){checks.push(/Controlled process/.test(error.message))}
try{process.dlopen({},'/not-a-real-fixture.node')}catch(error){checks.push(/Controlled native/.test(error.message))}
let bounded=false;for(let n=0;n<200;n++){try{cp.spawn('fixture-not-a-program')}catch(error){if(/journal limit/.test(error.message))bounded=true}}
console.log(JSON.stringify({pid:process.pid,checks,bounded}));`
  const result = await probe(['--require', preload, '-e', code])
  assert.equal(result.checks.length, 18)
  assert.ok(result.checks.every(Boolean))
  assert.equal(result.bounded, true)
  assert.equal(readFileSync(journal, 'utf8').trim().split('\n').length, 128)
})
