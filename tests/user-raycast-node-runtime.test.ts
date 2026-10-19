import assert from 'node:assert/strict'
import { createServer, type Server as HttpServer } from 'node:http'
import { createServer as createTcpServer, type Server as NetServer, type Socket } from 'node:net'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'

const owner = { webContentsId: 829 }
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const nodePath = process.execPath
const deadlineMs = 10_000
const wait = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds))

async function until<T>(read: () => T | undefined, label: string, timeout = deadlineMs): Promise<T> {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const value = read()
    if (value !== undefined) return value
    await wait(10)
  }
  assert.fail(`Timed out waiting for ${label}`)
}

async function listen(server: HttpServer, label: string): Promise<number> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => { server.off('error', reject); resolve() })
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string', `${label} has a TCP address`)
  return address.port
}

async function closeServer(server: HttpServer | NetServer, sockets: Set<Socket>): Promise<void> {
  for (const socket of sockets) socket.destroy()
  if (!server.listening) return
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
}

async function waitGroupGone(pid: number | undefined, timeout = 5_000): Promise<boolean> {
  if (!pid) return true
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try { process.kill(-pid, 0) } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ESRCH') return true
      throw error
    }
    await wait(20)
  }
  return false
}

async function emergencyStopGroup(pid: number | undefined): Promise<boolean> {
  if (!pid) return true
  try { process.kill(-pid, 'SIGKILL') } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ESRCH') return true
    throw error
  }
  return waitGroupGone(pid)
}

function privateRoot(): { path: string; dev: number; ino: number } {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-node-runtime-'))
  chmodSync(root, 0o700)
  const stat = lstatSync(root)
  assert.equal(stat.isDirectory(), true)
  assert.equal(stat.isSymbolicLink(), false)
  assert.equal(stat.mode & 0o777, 0o700)
  return { path: root, dev: stat.dev, ino: stat.ino }
}

function removePrivateRoot(identity: { path: string; dev: number; ino: number }): boolean {
  try {
    const current = lstatSync(identity.path)
    if (!current.isDirectory() || current.isSymbolicLink() || current.dev !== identity.dev || current.ino !== identity.ino || (current.mode & 0o777) !== 0o700) return false
    rmSync(identity.path, { recursive: true, force: false })
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return true
    throw error
  }
}

test('a selected command can use bounded Node file, HTTP, TCP and WebAssembly APIs', { timeout: 20_000 }, async t => {
  const rootIdentity = privateRoot(), root = rootIdentity.path
  t.diagnostic(`Owned Node fixture root: ${JSON.stringify(rootIdentity)}`)
  const source = join(root, 'source'), runtime = join(root, 'runtime'), installed = join(root, 'installed')
  mkdirSync(source)
  const roundtrip = join(root, 'roundtrip.bin'), missingOutput = join(root, 'missing-output.bin')
  const marker = join(root, 'result.json')
  const payload = Buffer.from([0, 1, 2, 10, 13, 127, 128, 254, 255, 0, 42])
  const wasm = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0, 1, 7, 1, 96, 2, 127, 127, 1, 127, 3, 2, 1, 0, 7, 7, 1, 3, 97, 100, 100, 0, 0, 10, 9, 1, 7, 0, 32, 0, 32, 1, 106, 11])
  const parentWasm = new WebAssembly.Instance(new WebAssembly.Module(wasm))
  assert.equal((parentWasm.exports.add as (left: number, right: number) => number)(20, 22), 42, 'the fixture module exports add')
  mkdirSync(join(source, 'assets'))
  writeFileSync(join(source, 'assets', 'payload.bin'), payload)

  const httpSockets = new Set<Socket>()
  let heldResponseClosed = false
  let heldRequestCount = 0
  const httpServer = createServer((request, response) => {
    if (request.url === '/stream') {
      response.writeHead(200, { 'content-type': 'application/octet-stream' })
      response.write(Buffer.from([0, 1, 2]))
      setImmediate(() => { if (response.destroyed) return; response.write(Buffer.from([10, 13, 127])); setImmediate(() => { if (!response.destroyed) response.end(Buffer.from([128, 254, 255, 0, 42])) }) })
      return
    }
    if (request.url === '/module.wasm') {
      response.writeHead(200, { 'content-type': 'application/wasm' })
      response.end(wasm)
      return
    }
    if (request.url === '/held') {
      heldRequestCount++
      response.writeHead(200, { 'content-type': 'application/octet-stream' })
      response.flushHeaders()
      response.on('close', () => { if (!response.writableEnded) heldResponseClosed = true })
      return
    }
    response.writeHead(404).end()
  })
  httpServer.on('connection', socket => { httpSockets.add(socket); socket.on('error', () => {}); socket.once('close', () => httpSockets.delete(socket)) })

  const tcpSockets = new Set<Socket>()
  const tcpServer = createTcpServer(socket => {
    tcpSockets.add(socket)
    socket.on('error', () => {})
    socket.once('close', () => tcpSockets.delete(socket))
    socket.on('data', bytes => socket.write(bytes))
  })

  let httpPort = 0, tcpPort = 0
  const install = new UserRaycastInstall(installed)
  const nativeEffects: string[] = [], errors: string[] = [], messages: UserRaycastMessage[] = []
  let pid: number | undefined
  let rootCanBeRemoved = true, normalCloseConfirmed = false
  const denyNative = (name: string): never => { nativeEffects.push(name); throw new Error(`Native effect prohibited: ${name}`) }
  const manager = new UserRaycastManager({
    install, runtime, nodePath, artifact,
    onMessage: (_owner, message) => messages.push(message),
    onError: (_owner, error) => errors.push(error.message),
    copyText: () => denyNative('copy'),
    openWebURL: () => denyNative('openWeb'),
    showInFinder: () => denyNative('showInFinder'),
    openFile: () => denyNative('openFile'),
    openApplication: () => denyNative('openApplication'),
    trashPaths: () => denyNative('trash'),
  })
  try {
    httpPort = await listen(httpServer, 'loopback HTTP fixture')
    tcpPort = await new Promise<number>((resolve, reject) => {
      tcpServer.once('error', reject)
      tcpServer.listen(0, '127.0.0.1', () => {
        tcpServer.off('error', reject)
        const address = tcpServer.address()
        assert.ok(address && typeof address !== 'string')
        resolve(address.port)
      })
    })
    const httpBase = `http://127.0.0.1:${httpPort}`
    const code = `
      const api=require('@raycast/api'),fs=require('node:fs'),path=require('node:path'),net=require('node:net');
      const {Readable,Transform}=require('node:stream');const {pipeline}=require('node:stream/promises');
      const {createWriteStream,createReadStream}=fs;const marker=${JSON.stringify(marker)};
      const fail=(message)=>{throw Error(message)};
      exports.default=async()=>{
        const input=path.join(api.environment.assetsPath,'payload.bin'),output=${JSON.stringify(roundtrip)};
        let transformChunks=0;
        const read=createReadStream(input,{highWaterMark:3}), transform=new Transform({highWaterMark:3,transform(chunk,_encoding,done){transformChunks++;done(null,Buffer.from(chunk))}}), write=createWriteStream(output,{highWaterMark:3});
        await pipeline(read,transform,write);
        if(!read.closed||!write.closed||transformChunks<4||!fs.readFileSync(output).equals(fs.readFileSync(input)))fail('file stream roundtrip, chunking or close failed');
        const missing=createReadStream(path.join(api.environment.assetsPath,'missing-input.bin'),{highWaterMark:3}),missingWrite=createWriteStream(${JSON.stringify(missingOutput)},{highWaterMark:3});
        let missingCode='';try{await pipeline(missing,missingWrite)}catch(error){missingCode=error.code||''}
        if(missingCode!=='ENOENT'||!missing.closed||!missingWrite.closed)fail('missing file stream did not reject and close');
        const response=await fetch(${JSON.stringify(httpBase)}+'/stream');if(!response.ok||!response.body)fail('HTTP stream unavailable');
        await pipeline(Readable.fromWeb(response.body,{highWaterMark:3}),createWriteStream(path.join(process.cwd(),'http.bin'),{highWaterMark:3}));
        const httpBytes=fs.readFileSync(path.join(process.cwd(),'http.bin'));
        if(!httpBytes.equals(fs.readFileSync(input)))fail('HTTP streamed bytes changed');
        const abort=new AbortController(),held=await fetch(${JSON.stringify(httpBase)}+'/held',{signal:abort.signal});
        const heldPipeline=pipeline(Readable.fromWeb(held.body),new Transform({transform(chunk,_encoding,done){done(null,chunk)}}));
        abort.abort();let abortName='';try{await heldPipeline}catch(error){abortName=error.name||''}
        if(abortName!=='AbortError')fail('held HTTP stream did not abort');
        const echoed=await new Promise((resolve,reject)=>{const socket=net.connect(${tcpPort},'127.0.0.1');let result=Buffer.alloc(0);socket.once('error',reject);socket.on('data',chunk=>{result=Buffer.concat([result,chunk]);if(result.length>=fs.readFileSync(input).length){socket.end();resolve(result)}});socket.once('connect',()=>socket.write(fs.readFileSync(input))) });
        if(!Buffer.from(echoed).equals(fs.readFileSync(input)))fail('TCP echo bytes changed');
        const bytes=Buffer.from(${JSON.stringify([...wasm])});
        const compiled=await WebAssembly.compile(bytes),instance=await WebAssembly.instantiate(compiled);
        const compiledResult=instance.exports.add(20,22);if(compiledResult!==42)fail('WebAssembly instantiate computation failed');
        const compiledStreaming=await WebAssembly.compileStreaming(fetch(${JSON.stringify(httpBase)}+'/module.wasm'));
        const streamed=await WebAssembly.instantiateStreaming(fetch(${JSON.stringify(httpBase)}+'/module.wasm'));
        const compiledStreamingInstance=await WebAssembly.instantiate(compiledStreaming);
        const compiledStreamingResult=compiledStreamingInstance.exports.add(20,22),streamingResult=streamed.instance.exports.add(-8,50);
        if(compiledStreamingResult!==42||streamingResult!==42)fail('WebAssembly streaming computation failed');
        fs.writeFileSync(marker+'.pending',JSON.stringify({pid:process.pid,fileBytes:fs.readFileSync(output).toString('hex'),httpBytes:httpBytes.toString('hex'),tcpBytes:Buffer.from(echoed).toString('hex'),transformChunks,missingCode,readClosed:read.closed,writeClosed:write.closed,missingClosed:missing.closed,missingWriteClosed:missingWrite.closed,abortName,wasmResults:[compiledResult,compiledStreamingResult,streamingResult]}));fs.renameSync(marker+'.pending',marker);
      };
    `
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'node-runtime-characterization', title: 'Node Runtime Characterization', commands: [{ name: 'exercise', title: 'Exercise Node Runtime', mode: 'no-view' }] }))
    writeFileSync(join(source, 'exercise.js'), code)
    await buildUserRaycast(runtime)
    const selected = install.prepare(source, 'exercise')
    install.approve(selected.digest); install.enable()
    await manager.start(owner)
    pid = manager.childPid
    const result = await until(() => messages.find(message => message.type === 'outcome'), 'command outcome')
    assert.equal(result.type, 'outcome')
    assert.equal(result.succeeded, true, result.message)
    const detail = await until(() => existsSync(marker) ? JSON.parse(readFileSync(marker, 'utf8')) as Record<string, unknown> : undefined, 'private I/O result marker')
    if (pid !== undefined) assert.equal(detail.pid, pid, 'the command receipt identifies the Manager-owned process')
    else if (typeof detail.pid === 'number') pid = detail.pid
    assert.ok(pid, 'the process receipt identifies the selected child even if it finished before Manager state was read')
    t.diagnostic(`Owned fixture process group: ${pid}`)
    const hex = payload.toString('hex')
    assert.equal(detail.fileBytes, hex)
    assert.equal(detail.httpBytes, hex)
    assert.equal(detail.tcpBytes, hex)
    assert.ok(Number(detail.transformChunks) >= 4, 'the file input reaches the Transform in multiple chunks')
    assert.equal(detail.missingCode, 'ENOENT')
    assert.equal(detail.readClosed, true); assert.equal(detail.writeClosed, true)
    assert.equal(detail.missingClosed, true); assert.equal(detail.missingWriteClosed, true)
    assert.equal(detail.abortName, 'AbortError')
    assert.deepEqual(detail.wasmResults, [42, 42, 42])
    assert.equal(heldRequestCount, 1)
    await until(() => heldResponseClosed ? true : undefined, 'aborted loopback HTTP response closure')
    assert.deepEqual(nativeEffects, [])
    assert.deepEqual(errors, [])
    await manager.close()
    assert.equal(manager.childPid, undefined)
    normalCloseConfirmed = true
    const closedPid = pid
    assert.ok(await waitGroupGone(pid), 'normal Manager close removes the complete no-view process group')
    t.diagnostic(`Confirmed Manager child process group ${closedPid} stopped (ESRCH)`)
    pid = undefined
  } finally {
    pid ??= manager.childPid
    let closeError: unknown
    try { await manager.close(); normalCloseConfirmed = true } catch (error) { closeError = error; rootCanBeRemoved = false }
    const groupGone = await waitGroupGone(pid)
    if (!groupGone) { await emergencyStopGroup(pid); rootCanBeRemoved = false }
    await Promise.all([closeServer(httpServer, httpSockets), closeServer(tcpServer, tcpSockets)])
    if (rootCanBeRemoved && normalCloseConfirmed && groupGone) rootCanBeRemoved = removePrivateRoot(rootIdentity)
    if (!rootCanBeRemoved) t.diagnostic(`Preserved private fixture root because normal cleanup, process identity, or process-group shutdown was not confirmed: ${root}`)
    if (closeError) throw closeError
    assert.ok(rootCanBeRemoved, 'normal cleanup and unchanged private root identity must be confirmed')
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed owned Node fixture root: ${root}`)
  }
})

test('closing a selected command stops its exchanged-stdin descendant in the owned process group', { timeout: 20_000 }, async t => {
  const rootIdentity = privateRoot(), root = rootIdentity.path
  t.diagnostic(`Owned Node fixture root: ${JSON.stringify(rootIdentity)}`)
  const source = join(root, 'source'), runtime = join(root, 'runtime'), installed = join(root, 'installed')
  mkdirSync(source)
  const marker = join(root, 'descendant.json'), heartbeat = join(root, 'descendant-heartbeat.bin')
  const install = new UserRaycastInstall(installed)
  const nativeEffects: string[] = [], errors: string[] = [], messages: UserRaycastMessage[] = []
  let pid: number | undefined
  let descendantPid: number | undefined
  let rootCanBeRemoved = true, normalCloseConfirmed = false
  const denyNative = (name: string): never => { nativeEffects.push(name); throw new Error(`Native effect prohibited: ${name}`) }
  const manager = new UserRaycastManager({
    install, runtime, nodePath, artifact,
    onMessage: (_owner, message) => messages.push(message),
    onError: (_owner, error) => errors.push(error.message),
    copyText: () => denyNative('copy'),
    openWebURL: () => denyNative('openWeb'),
    showInFinder: () => denyNative('showInFinder'),
    openFile: () => denyNative('openFile'),
    openApplication: () => denyNative('openApplication'),
    trashPaths: () => denyNative('trash'),
  })
  try {
    const descendant = `
      const fs=require('node:fs');let input='',steps=0;
      const groupAlive=(()=>{try{process.kill(-process.ppid,0);return true}catch{return false}})();
      process.stdout.write(JSON.stringify({pid:process.pid,parentPid:process.ppid,groupAlive})+'\\n');
      process.stdin.setEncoding('utf8');process.stdin.on('data',value=>{input+=value;for(;;){const split=input.indexOf('\\n');if(split<0)break;const line=input.slice(0,split);input=input.slice(split+1);if(line==='fixture-ping-one')process.stdout.write('ACK:one\\n');else if(line==='fixture-ping-two')process.stdout.write('ACK:two\\n')}});
      const timer=setInterval(()=>{if(steps>=40){clearInterval(timer);return}steps++;fs.appendFileSync(${JSON.stringify(heartbeat)},'x')},40);
    `
    const command = `
      const React=require('react'),{List}=require('@raycast/api'),{spawn}=require('node:child_process'),fs=require('node:fs');
      const marker=${JSON.stringify(marker)};
      exports.default=function Command(){
        React.useEffect(()=>{
        const child=spawn(${JSON.stringify(nodePath)},['-e',${JSON.stringify(descendant)}],{stdio:['pipe','pipe','ignore']});
        child.stdout.setEncoding('utf8');let pending='',receipt,step=0;
        child.stdout.on('data',chunk=>{pending+=chunk;for(;;){const split=pending.indexOf('\\n');if(split<0)break;const line=pending.slice(0,split);pending=pending.slice(split+1);if(!receipt){receipt=JSON.parse(line);child.stdin.write('fixture-ping-one\\n')}else if(step===0&&line==='ACK:one'){step=1;child.stdin.write('fixture-ping-two\\n')}else if(step===1&&line==='ACK:two'){step=2;fs.writeFileSync(marker+'.pending',JSON.stringify({rootPid:process.pid,...receipt,acknowledgements:['ACK:one','ACK:two']}));fs.renameSync(marker+'.pending',marker)}}});
        return ()=>{child.stdin.end()};
        },[]);
        return React.createElement(List,null,React.createElement(List.Item,{title:'Owned descendant fixture',subtitle:'stdin exchange pending'}));
      };
    `
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'node-descendant-characterization', title: 'Node Descendant Characterization', commands: [{ name: 'run', title: 'Run Descendant Fixture', mode: 'view' }] }))
    writeFileSync(join(source, 'run.js'), command)
    await buildUserRaycast(runtime)
    const selected = install.prepare(source, 'run')
    install.approve(selected.digest); install.enable()
    await manager.start(owner)
    pid = manager.childPid
    assert.ok(pid, 'the selected view command has an owned process group')
    t.diagnostic(`Owned fixture process group: ${pid}`)
    await until(() => existsSync(marker) ? JSON.parse(readFileSync(marker, 'utf8')) as Record<string, unknown> : undefined, 'descendant stdin exchange receipt')
    const receipt = JSON.parse(readFileSync(marker, 'utf8')) as { rootPid: number; pid: number; parentPid: number; groupAlive: boolean; acknowledgements: string[] }
    descendantPid = receipt.pid
    t.diagnostic(`Owned fixture descendant: ${descendantPid}`)
    assert.equal(receipt.rootPid, pid)
    assert.equal(receipt.parentPid, pid)
    assert.notEqual(receipt.pid, pid)
    assert.equal(receipt.groupAlive, true, 'the descendant observes its parent process group')
    assert.deepEqual(receipt.acknowledgements, ['ACK:one', 'ACK:two'])
    const ps = execFileSync('/bin/ps', ['-o', 'pid=,ppid=,pgid=', '-p', String(descendantPid)], { encoding: 'utf8', timeout: 2_000 }).trim().split(/\s+/).map(Number)
    assert.deepEqual(ps, [descendantPid, pid, pid], 'the descendant shares the Manager child process group')
    await until(() => existsSync(heartbeat) && readFileSync(heartbeat).length >= 2 ? true : undefined, 'active descendant heartbeat')
    assert.ok(messages.some(message => message.type === 'ready'), 'view command published a normal ready projection')
    assert.deepEqual(nativeEffects, [])
    assert.deepEqual(errors, [])
    await manager.close()
    assert.equal(manager.childPid, undefined)
    normalCloseConfirmed = true
    const closedPid = pid
    assert.ok(await waitGroupGone(pid), 'normal Manager close removes the owned process group including the descendant')
    pid = undefined
    const deadline = Date.now() + deadlineMs
    while (Date.now() < deadline) {
      try { process.kill(descendantPid, 0) } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ESRCH') break
        throw error
      }
      await wait(20)
    }
    assert.throws(() => process.kill(descendantPid!, 0), /ESRCH/)
    t.diagnostic(`Confirmed Manager child ${closedPid} and descendant ${descendantPid} stopped; process group returned ESRCH`)
    const stoppedLength = readFileSync(heartbeat).length
    await wait(100)
    assert.equal(readFileSync(heartbeat).length, stoppedLength, 'the descendant cannot append after its process group stops')
  } finally {
    pid ??= manager.childPid
    let closeError: unknown
    try { await manager.close(); normalCloseConfirmed = true } catch (error) { closeError = error; rootCanBeRemoved = false }
    const groupGone = await waitGroupGone(pid)
    if (!groupGone) { await emergencyStopGroup(pid); rootCanBeRemoved = false }
    if (groupGone && descendantPid !== undefined) {
      try { process.kill(descendantPid, 0); rootCanBeRemoved = false } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error
      }
    }
    if (rootCanBeRemoved && normalCloseConfirmed && groupGone) rootCanBeRemoved = removePrivateRoot(rootIdentity)
    if (!rootCanBeRemoved) t.diagnostic(`Preserved private fixture root because normal cleanup, process identity, or process-group shutdown was not confirmed: ${root}`)
    if (closeError) throw closeError
    assert.ok(rootCanBeRemoved, 'normal cleanup and unchanged private root identity must be confirmed')
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed owned Node fixture root: ${root}`)
  }
})
