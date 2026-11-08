import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {spawnOwnedChild,stopOwnedChild,hasOwnedChildRetired} from '/Users/taowang/projects/tockteam/src/user-raycast-process.ts'

const fixed=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
function checkRoot(config) {
  const stat=fs.lstatSync(config.root)
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===process.getuid()&&(stat.mode&0o777)===0o700)
  assert.equal(fs.realpathSync(config.root),config.root)
  for(const key of ['dev','ino','uid','mode'])assert.equal(stat[key],config.owner[key])
}
function loadMarkers(marker) {
  assert.equal(fs.realpathSync(marker.path),marker.path)
  assert.deepEqual(fixed(fs.lstatSync(marker.path,{bigint:true})),marker.identity)
  const fd=fs.openSync(marker.path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW)
  try {
    assert.deepEqual(fixed(fs.fstatSync(fd,{bigint:true})),marker.identity)
    const bytes=fs.readFileSync(fd)
    assert.equal(bytes.length,marker.bytes)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),marker.sha256)
    assert.deepEqual(fixed(fs.fstatSync(fd,{bigint:true})),marker.identity)
  } finally {fs.closeSync(fd)}
  const binding=createRequire(import.meta.url)(marker.path)
  assert.deepEqual(fixed(fs.lstatSync(marker.path,{bigint:true})),marker.identity)
  assert.equal(typeof binding.begin,'function');assert.equal(typeof binding.end,'function')
  return binding
}
export async function withTailProfile(config,run) {
  assert.equal(process.type,'browser')
  assert.equal(process.arch,'arm64')
  assert.equal(process.execPath,config.expectedExecutable)
  assert.ok(Number.isSafeInteger(process.pid)&&process.pid>1)
  checkRoot(config)
  const trace=join(config.root,'native-tail.trace')
  assert.throws(()=>fs.lstatSync(trace),{code:'ENOENT'})
  const marks=loadMarkers(config.marker)
  const env={HOME:process.env.HOME,PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',TMPDIR:join(config.root,'tmp'),
    CFFIXED_USER_HOME:join(config.root,'trace-home'),XDG_CACHE_HOME:join(config.root,'trace-home/cache')}
  const args=['record','--template','Time Profiler','--instrument','Points of Interest','--attach',String(process.pid),'--time-limit','6s','--no-prompt','--output',trace]
  const child=spawnOwnedChild('/usr/bin/xctrace',args,{cwd:config.root,env,stdio:['ignore','pipe','pipe'],detached:true})
  let out='',err='',terminal,spawnError,overflow=false,measurement
  child.once('error',error=>{spawnError=error})
  child.once('close',(code,signal)=>{terminal={code,signal}})
  for(const [stream,kind] of [[child.stdout,'out'],[child.stderr,'err']])stream.on('data',chunk=>{
    if(out.length+err.length+chunk.length>32768){overflow=true;return}
    if(kind==='out')out+=chunk;else err+=chunk
  })
  const wait=async (condition,timeout,label)=>{
    const deadline=performance.now()+timeout
    for(;;){
      if(spawnError)throw spawnError
      assert.equal(overflow,false)
      const value=condition();if(value)return value
      assert.ok(performance.now()<deadline,label)
      await delay(100)
    }
  }
  try{
    await wait(()=>{
      assert.equal(terminal,undefined,out+' '+err)
      return /Ctrl-C to stop (?:the )?recording/iu.test(out+' '+err)
    },12000,'Profiler did not confirm prompt-free attach')
    await delay(200)
    measurement=await run(marks)
    await wait(()=>terminal,35000,'Profiler output did not finish')
    assert.deepEqual(terminal,{code:0,signal:null},out+' '+err)
    assert.ok(fs.lstatSync(trace).isDirectory())
    assert.equal(fs.realpathSync(trace),trace)
  }finally{
    await stopOwnedChild(child,250,true)
    assert.equal(hasOwnedChildRetired(child,{group:true}),true)
    checkRoot(config)
  }
  return {...measurement,profiler:{pid:child.pid,targetPid:process.pid,trace,terminal,retired:true,out,err}}
}
