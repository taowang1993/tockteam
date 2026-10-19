import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import type { Server, Socket } from 'node:net'
import type { TestContext } from 'node:test'
import { UserRaycastInstall } from '../../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../../src/user-raycast-manager.ts'
// @ts-expect-error First-party runtime builder is JavaScript-only.
import { buildUserRaycast } from '../../scripts/user-raycast-build.mjs'
// @ts-expect-error First-party process-group retirement is JavaScript-only.
import { stopOwnedChild } from '../../scripts/trusted-raycast-process.mjs'

export async function until<T>(read: () => T | undefined, label: string): Promise<T> {
  const end = Date.now() + 10_000
  while (Date.now() < end) { const value = read(); if (value !== undefined) return value; await new Promise(resolve => setTimeout(resolve, 10)) }
  assert.fail('Timed out waiting for '+label)
}
async function groupGone(pid: number): Promise<void> {
  await until(() => { try { process.kill(-pid, 0); return undefined } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return true; throw error } }, 'owned network command group retirement')
  assert.throws(() => process.kill(pid, 0), /ESRCH/)
}

/** Actual first-party command admission, with native effects denied and exclusive private fixture custody. */
export function nodeNetworkFixture(t: TestContext, name: string, mode: 'view' | 'no-view' = 'no-view') {
  assert.match(name, /^[a-z-]{1,64}$/)
  const root = mkdtempSync(join(tmpdir(),'tockteam-node-network-'+name+'-'))
  chmodSync(root,0o700)
  const identity=lstatSync(root), source=join(root,'source'), runtime=join(root,'runtime'), marker=join(root,'result.json')
  const install=new UserRaycastInstall(join(root,'installed')), messages:UserRaycastMessage[]=[], errors:string[]=[], nativeEffects:string[]=[], pids=new Set<number>()
  const cleanups:Array<()=>Promise<void>>=[]
  const deny=(name:string):never=>{nativeEffects.push(name);throw Error('Native effect prohibited in Node network fixture')}
  const manager=new UserRaycastManager({install,runtime,nodePath:process.execPath,artifact:resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage:(_owner,message)=>{if(manager.childPid)pids.add(manager.childPid);messages.push(message)},onError:(_owner,error)=>errors.push(error.message),
    copyText:()=>deny('copy'),openWebURL:()=>deny('browser'),showInFinder:()=>deny('finder'),openFile:()=>deny('open'),openApplication:()=>deny('application'),trashPaths:()=>deny('trash'),
  })
  const close=async()=>{await manager.close();for(const pid of pids)await groupGone(pid)}
  t.after(async()=>{
    const results=await Promise.allSettled([close(),...cleanups.reverse().map(cleanup=>cleanup())])
    const rejected=results.filter((result):result is PromiseRejectedResult=>result.status==='rejected')
    if(rejected.length){t.diagnostic('Preserved network fixture after unconfirmed cleanup: '+root);throw new AggregateError(rejected.map(result=>result.reason),'Network fixture cleanup failed')}
    assert.deepEqual(nativeEffects,[])
    const current=lstatSync(root)
    assert.equal(current.isDirectory(),true);assert.equal(current.isSymbolicLink(),false)
    assert.equal(current.dev,identity.dev);assert.equal(current.ino,identity.ino);assert.equal(current.mode&0o777,0o700)
    rmSync(root,{recursive:true,force:false});assert.equal(existsSync(root),false)
    t.diagnostic('Stopped Node network command groups: '+[...pids].join(','))
    t.diagnostic('Removed private Node network fixture: '+root)
  })
  mkdirSync(join(source,'assets'),{recursive:true})
  return {root,source,marker,manager,messages,errors,nativeEffects,pids,own:(cleanup:()=>Promise<void>)=>cleanups.push(cleanup),close,
    start:async(code:string,assets:Record<string,Buffer>={})=>{
      for(const[name,bytes]of Object.entries(assets)){assert.match(name,/^[\w.-]+$/);writeFileSync(join(source,'assets',name),bytes)}
      writeFileSync(join(source,'package.json'),JSON.stringify({name:'node-network-'+name,title:'Node Network Fixture',commands:[{name:'exercise',title:'Exercise Node Network',mode}]}))
      writeFileSync(join(source,'exercise.js'),code)
      await buildUserRaycast(runtime)
      const selected=install.prepare(source,'exercise');install.approve(selected.digest);install.enable()
      await manager.start({webContentsId:857})
      if(manager.childPid)pids.add(manager.childPid)
    },
    result:async<T extends {pid:number}>():Promise<T>=>{
      const value=await until(()=>existsSync(marker)?JSON.parse(readFileSync(marker,'utf8')) as T:undefined,'network command result')
      assert.equal(pids.has(value.pid),true,'The result belongs to the actual Manager-owned process')
      return value
    },
    outcome:async()=>{
      const value=await until(()=>messages.find(message=>message.type==='outcome'),'network command outcome')
      assert.equal(value.type,'outcome');assert.equal(value.succeeded,true,value.message);assert.deepEqual(errors,[])
    },
  }
}
export type NodeNetworkFixture=ReturnType<typeof nodeNetworkFixture>

export async function listenNetworkServer(f:NodeNetworkFixture,server:Server):Promise<number> {
  const sockets=new Set<Socket>()
  server.on('connection',socket=>{sockets.add(socket);socket.on('error',()=>{});socket.once('close',()=>sockets.delete(socket))})
  f.own(async()=>{
    for(const socket of sockets)socket.destroy()
    if(server.listening)await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))
    assert.equal(server.listening,false);assert.equal(sockets.size,0)
  })
  await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.off('error',reject);resolve()})})
  const address=server.address();assert.ok(address&&typeof address!=='string');return address.port
}

/** One-day fixture-only certificate, never installed into a trust store or copied with its private key. */
export async function networkCertificate(t:TestContext,f:NodeNetworkFixture):Promise<{key:Buffer;cert:Buffer}> {
  const root=f.root
  const config=join(root,'openssl.cnf'),key=join(root,'fixture-key.pem'),cert=join(root,'fixture-cert.pem')
  writeFileSync(config,'[req]\nprompt=no\ndistinguished_name=dn\nx509_extensions=ext\n[dn]\nCN=localhost\n[ext]\nsubjectAltName=DNS:localhost,IP:127.0.0.1\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,digitalSignature,keyEncipherment,keyCertSign\nextendedKeyUsage=serverAuth\n')
  const child=spawn('/usr/bin/openssl',['req','-newkey','rsa:2048','-sha256','-nodes','-batch','-x509','-days','1','-config',config,'-keyout',key,'-out',cert],{
    detached:true,shell:false,cwd:root,stdio:['ignore','pipe','pipe'],env:{PATH:'/usr/bin:/bin',HOME:process.env.HOME,TMPDIR:root,RANDFILE:join(root,'rng.seed')},
  })
  let stopped=false
  const retire=async()=>{
    if(stopped)return
    await stopOwnedChild(child,250,true)
    if(child.pid)await groupGone(child.pid)
    stopped=true
    t.diagnostic('Stopped fixture certificate process group: '+child.pid)
  }
  f.own(retire)
  let timer:ReturnType<typeof setTimeout>|undefined
  try {
    await new Promise<void>((resolve,reject)=>{
      let size=0;const read=(chunk:Buffer)=>{size+=chunk.length;if(size>65536)reject(Error('Fixture certificate output exceeded its bound'))}
      child.stdout.on('data',read);child.stderr.on('data',read);child.once('error',reject);child.once('close',code=>code===0?resolve():reject(Error('Fixture certificate creation failed')))
      timer=setTimeout(()=>reject(Error('Fixture certificate creation timed out')),10_000)
    })
  } finally {
    clearTimeout(timer);await retire()
  }
  chmodSync(key,0o600);assert.equal(lstatSync(key).mode&0o777,0o600)
  return {key:readFileSync(key),cert:readFileSync(cert)}
}
