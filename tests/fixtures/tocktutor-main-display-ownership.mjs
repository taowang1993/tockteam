import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm'

const sourcePath=resolve(process.argv[2]),repo=resolve(dirname(sourcePath),'..'),scenario=process.argv[3],privateRoot='/private/tmp/tocktutor-main-display.noindex-fixture'
const files=new Map(),events={negativeGroupSignals:[],pgrepQueries:0,numericSignals:[],closedDuringCapture:false,censusAfterClose:0}
let child,terminalResolve
const terminal=new Promise(resolve=>{terminalResolve=resolve}),preparedPath=join(privateRoot,'prepared.json'),entry=join(privateRoot,'fixture-entry.mjs'),fixtureRoot=join(privateRoot,'fixture-root')
const plan={privateRoot,fixtureRoot,files:{}}
const put=(path,value)=>files.set(path,Buffer.isBuffer(value)?value.toString():String(value))
put(join(repo,'.beads/reports/2026-10-21-tocktutor-current-root-reproducibility.json'),JSON.stringify({outputs:[]}))
put(join(repo,'.beads/reports/2026-10-20-tocktutor-final-nested-rebuild.json'),JSON.stringify({reproducible:{files:[]}}))
put(join(repo,'node_modules/electron/dist/version'),'v42.3.0\n');put(join(repo,'node_modules/electron/package.json'),JSON.stringify({version:'42.3.0'}))
put(join(repo,'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'),'fixture Electron bytes')
put(preparedPath,JSON.stringify(plan));put(join(privateRoot,'main-display.json'),JSON.stringify({onMainDisplay:true,displayId:1,primaryDisplayId:1}))
class Emitter {
  listeners=new Map()
  on(name,fn){const rows=this.listeners.get(name)??[];rows.push(fn);this.listeners.set(name,rows);return this}
  once(name,fn){const wrapped=(...args)=>{this.off(name,wrapped);fn(...args)};return this.on(name,wrapped)}
  off(name,fn){this.listeners.set(name,(this.listeners.get(name)??[]).filter(row=>row!==fn));return this}
  emit(name,...args){for(const fn of [...(this.listeners.get(name)??[])])fn(...args)}
}
function makeChild(command,args){
  const value=Object.assign(new Emitter(),{pid:4401,exitCode:null,signalCode:null,spawnargs:[command,...args],stdout:new Emitter(),stderr:new Emitter(),closed:false,
    close(code=0){if(this.closed)return;this.closed=true;this.exitCode=code;this.emit('close',code,null)},kill(signal){this.signalCode=signal;this.close(null);return true}})
  child=value;return value
}
const fakeSpawn=(command,args)=>makeChild(command,args)
const execFileSync=(command)=>{
  if(command==='git')return 'fixture-head\n'
  if(command==='/bin/ps'){if(!child||child.closed){if(child)events.censusAfterClose++;return ''};return '4401 4400 4401 Mon Oct 26 10:01:00 2026 /private/fixture/Electron\n'}
  throw Error('Denied synchronous command '+command)
}
const execFile=(command,_args,_options,callback)=>{
  if(command==='/usr/bin/pgrep')events.pgrepQueries++
  const query=Object.assign(new Emitter(),{exitCode:null,signalCode:null,kill(){this.signalCode='SIGKILL';this.emit('close',null,'SIGKILL')}})
  queueMicrotask(()=>{if(command==='/bin/ps'){if(child?.closed)events.censusAfterClose++;callback(null,child&&!child.closed?'4401 4400 4401 501 Mon Oct 26 10:01:00 2026 a1\n':'','');query.exitCode=0}
    else if(command==='/usr/bin/pgrep'){const error=Object.assign(Error('No matching process'),{code:1,killed:false,signal:null});callback(error,'','');query.exitCode=1}
    else {callback(Error('Denied command '+command),'','');query.exitCode=1};query.emit('close',query.exitCode,null)})
  return query
}
const util=await import('node:util')
execFile[util.promisify.custom]=(...args)=>new Promise((resolve,reject)=>execFile(...args,(error,stdout,stderr)=>error?reject(error):resolve({stdout,stderr})))
const processMock={argv:[process.execPath,sourcePath],env:{HOME:'/private/home',PATH:'/usr/bin:/bin'},pid:4400,platform:'darwin',exitCode:0,getuid:()=>501,kill(pid,signal){events.numericSignals.push({pid,signal});if(pid<0)events.negativeGroupSignals.push({pid,signal});throw Object.assign(Error('Fake process signal'),{code:'ESRCH'})}}
const fs={existsSync:path=>files.has(path),mkdirSync(){},mkdtempSync:()=>privateRoot,readFileSync:path=>{if(!files.has(path))throw Error('Denied file read '+path);return files.get(path)},realpathSync:path=>path,writeFileSync:(path,value)=>put(path,value)}
const createServer=()=>({once(){return this},listen(_port,_host,callback){callback();return this},address(){return{port:43210}},close(callback){callback?.();return this}})
const parseArgs=()=>({values:{'main-display-authorized':true,'playwright-module':'fixture',surface:'reading'}})
const prepareGraphProof=()=>({preparedPath,entry})
const captureRun=async()=>{child.close(0);events.closedDuringCapture=true;if(scenario==='capture-error')throw Error('Controlled capture refusal');return{output:join(privateRoot,'capture-output'),proof:{captureChecksPassed:true,captures:[]}}}
const stubs=new Map([
  ['node:child_process',{execFile,execFileSync,spawn:fakeSpawn}],['node:fs',fs],['node:net',{createServer}],['node:util',{parseArgs,promisify:util.promisify}],
  ['./tocktutor-graph-proof.mjs',{prepareGraphProof}],['./capture-tocktutor.mjs',{captureRun,resolvePlaywrightBinding:()=>({proof:{fixture:true},chromium:{}}),selectSurfaces:()=>[{id:'reading'}]}],
])
const pure=new Map([['node:assert/strict',await import('node:assert/strict')],['node:crypto',await import('node:crypto')],['node:path',await import('node:path')],['node:url',await import('node:url')]])
const logs=[],errors=[],context=createContext({AbortController,Buffer,console:{log(line){logs.push(line);try{const value=JSON.parse(line);if(value.phase==='terminal')terminalResolve(value)}catch{}},error(error){errors.push(String(error))},warn(){}},process:processMock,setInterval,clearInterval,setTimeout,clearTimeout})
const sourceFiles=new Set([sourcePath,resolve(dirname(sourcePath),'process-cleanup.mjs'),resolve(dirname(sourcePath),'trusted-raycast-process.mjs')])
const modules=new Map(),sourceModule=path=>{
  if(modules.has(path))return modules.get(path)
  if(!sourceFiles.has(path))throw Error('Denied source import '+path)
  const mod=new SourceTextModule(readFileSync(path,'utf8'),{context,identifier:path,initializeImportMeta(meta){meta.filename=path;meta.dirname=dirname(path);meta.url=pathToFileURL(path).href}})
  modules.set(path,mod);return mod
}
const linker=async(specifier,referencing)=>{
  const exports=stubs.get(specifier)??pure.get(specifier)
  if(exports){const key='builtin:'+specifier;if(!modules.has(key))modules.set(key,new SyntheticModule(Object.keys(exports),function(){for(const [name,value]of Object.entries(exports))this.setExport(name,value)},{context,identifier:key}));return modules.get(key)}
  if(specifier.startsWith('node:'))throw Error('Denied builtin import '+specifier)
  const path=resolve(dirname(referencing.identifier),specifier)
  if(sourceFiles.has(path))return sourceModule(path)
  throw Error('Denied import '+specifier)
}
const mainModule=sourceModule(sourcePath)
await mainModule.link(linker);await mainModule.evaluate()
let timer
const final=await Promise.race([terminal,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Fixture completion timed out')),2000)})]).finally(()=>clearTimeout(timer))
const report=JSON.parse(files.get(join(privateRoot,'result.json'))),moduleExports=modules.get(resolve(dirname(sourcePath),'trusted-raycast-process.mjs'))
let retired=false
if(moduleExports?.status==='evaluated')retired=moduleExports.namespace.hasOwnedChildRetired(child,{group:true})
console.log(JSON.stringify({scenario,events,retired,report:{checksPassed:report.checksPassed,cleanupPassed:report.cleanupPassed,failure:report.failure,cleanupFailure:report.cleanupFailure},terminal:final,errors,fixtureExitCode:processMock.exitCode}))
