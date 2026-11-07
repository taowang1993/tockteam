import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs'
import { stringify } from 'node:querystring'
import { dirname, join } from 'node:path'
import { readFiles, digestFiles, UserRaycastInstall } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'
import { UserRaycastManager } from '/Users/taowang/projects/tockteam/src/user-raycast-manager.ts'
import { collectMainDisplayProcesses, superviseMainDisplayCapture } from '/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'
import { stopChildProcess } from '/Users/taowang/projects/tockteam/scripts/process-cleanup.mjs'

const repo = '/Users/taowang/projects/tockteam'
const expectedHead = "69a55e8af32b9d6df658ade0e4f8647b2749883c"
const proofPath = join(repo, '.beads/reports/2026-10-29-raycast-reviewed-builds.json')
const proofSha = '2e409e9e12e6f853a5140a3f4e0064ce6cc93204fec59b626d61c7f5b0beaa2b'
const packageProofPath = "/Users/taowang/projects/tockteam/.beads/reports/2026-11-08-raycast-packaged-interval-fallback-privacy/evidence/package-proof.json"
const packageProofSha = "33c7e944de4090611d70abe3b4bf6f8f7c6fed7e214c02ea7a46a7ce25f64c9c"
const packageResultPath = "/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-WoAkVR/result.json"
const packageResultSha = "33c7e944de4090611d70abe3b4bf6f8f7c6fed7e214c02ea7a46a7ce25f64c9c"
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
assert.equal(sha(readFileSync(proofPath)), proofSha)
const proof = read(proofPath), admitted = proof.admissionReceipt.results.filter(row => row.success)
assert.equal(admitted.length, 9)
assert.equal(proof.admissionReceipt.results.find(row => row.folder === 'linear')?.success, false, 'Linear must remain not admitted')
const packageProof = read(packageProofPath), packageResult = read(packageResultPath)
assert.equal(sha(readFileSync(packageProofPath)), packageProofSha)
assert.equal(sha(readFileSync(packageResultPath)), packageResultSha)
assert.deepEqual(packageProof, packageResult)
assert.equal(packageResult.signatureVerified, true)
assert.equal(packageResult.inspection.main.sha256, 'd71096226a2f0b125ef7f8eb52e75e40465e84737722d1b36e141bf46d69f52c')
assert.equal(packageResult.bundle.sha256, 'b120089889a7b22b96b0cc267e2c6f15caed80fa856f4e9d777434241d66c667')
assert.equal(packageResult.built, true); assert.equal(packageResult.launched, false); assert.equal(packageResult.installed, false)
const app = packageResult.privateApp
assert.ok(app.endsWith('/TockTeam Desktop.app'))
const resources = join(app, 'Contents/Resources')
const runtime = join(resources, 'app.asar.unpacked/dist/user-raycast')
const node = join(resources, 'node-runtime/bin/node')
assert.equal(sha(readFileSync(node)), '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
assert.equal(lstatSync(node).size, 121911744)
for (const [name, expectedSha, expectedBytes] of [["api.mjs","f596bdd8696db005d01aebbe40992b17ea470b57f8bcf34fe3fd7a010e17b0d6",199435],["child.mjs","fd23ff092ed7e1625bb1cee390f98e297793c1b1355b5289ff160ae63dfd28bf",779460]]) {
  const packaged = join(runtime, name)
  assert.equal(sha(readFileSync(packaged)), expectedSha)
  assert.equal(lstatSync(packaged).size, expectedBytes)
}
for (const [path, expectedSha] of [["src/user-raycast-manager.ts","dcd0d53bd024e28eba454e9f2036fb01ddd6f61f91989ee50524bd587d704b86"],["src/user-raycast-install.ts","7bbe816879e7d7e3ca39a2a5ab73aeb8f19eae0523647aa4e178c22065622135"],["src/user-raycast-process.ts","15d942c3676df64e8cd5505592b6b016affbb6de531c38e43819e5bd1b21d1a4"],["src/user-raycast-command-owner.ts","b8c141dfd3a5e0b6c6fc3223c115712cc2848cd79cd5d6bd0aaa2c43902b95bb"],["scripts/trusted-raycast-process.mjs","81b814bbf45b58bf82347d9b59cfc24f9f6d2c439f7c14775db9d14a36be0993"],["src/user-raycast-child.ts","f0ece2ac3810d8066a86c8aeb1a96aa1e8a40c1302bc7f0751575da85fbd93d1"],["plugins/trusted-raycast/vendor/google-translate.tar","7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac"]]) {
  assert.equal(sha(readFileSync(join(repo, path))), expectedSha, 'Source pin changed: '+path)
}
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), expectedHead)
assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: repo, encoding: 'utf8' }).trim(), '', 'Checkout must be clean before packaged runtime proof')
const controls = "/Users/taowang/projects/tockteam/scripts/user-raycast-controlled-runtime.cjs"
assert.equal(sha(readFileSync(controls)), "773d46c8c34704b3309cb6fe29840386b2c825a94f37e3151c55e2017f1b8dc3")
assert.equal(sha(readFileSync("/Users/taowang/projects/tockteam/scripts/user-raycast-controlled-http.cjs")), "8235753c427b20c976b2b1a366aefc8879735280c40b4f0b0b2379cab9c65f4f")
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
const pin = path => { const stat = lstatSync(path), bytes = stat.isSymbolicLink() ? Buffer.from(readlinkSync(path)) : readFileSync(path); return { path, mode: stat.mode, bytes: bytes.length, sha256: sha(bytes) } }
const validate = row => {
  const files = readFiles(row.built)
  assert.equal(digestFiles(files), row.digest)
  assert.equal(files.size, row.files.length)
  for (const entry of row.files) { assert.equal(sha(files.get(entry.path)), entry.sha256); assert.equal(files.isExecutable(entry.path), entry.executable) }
}

if (process.argv[2] === 'check-inputs') {
  assert.equal(admitted.flatMap(row => row.selectedCommands).length, 12)
  for (const row of admitted) validate(row)
  console.log(JSON.stringify({readyToRun: true, extensionsStarted: 0, approvedOutputs: admitted.length}))
} else if (process.argv[2] === 'worker') {
  const [root, folder, command] = process.argv.slice(3)
  assert.ok(root.startsWith(join(repo, '.cache/raycast-real-runs.noindex-')))
  if (folder === 'prepare') {
    save(join(root,'host-build.json'),{success:true,rebuilt:false,packagedRuntime:runtime,node,packageResultSha256:packageResultSha})
  } else {
    const row = admitted.find(item => item.folder === folder)
    assert.ok(row && row.selectedCommands.some(item => item.command === command))
    validate(row)
    const workspace = join(root, folder + '--' + command), record = { folder, command, digest: row.digest, startedAt: new Date().toISOString(), booted: false, messages: [], errors: [], controlledEffects: [], groups: [], GUI: false, realNativeEffects: false }
    const install = new UserRaycastInstall(join(workspace, 'install'))
    const selected = install.prepare(row.built, command)
    assert.equal(selected.digest, row.digest)
    install.approve(selected.digest); install.enable()
    const fixtureApp = { name: 'Fixture Application', path: join(workspace, 'Fixture.app'), bundleId: 'test.fixture.application' }
    const values = install.preferences(command, row.digest)
    const edits = {}
    for (const definition of values.definitions) if (definition.kind === 'appPicker') edits[definition.name] = fixtureApp.path
    if (folder === 'google-translate') Object.assign(edits,{autoInput:false,langFrom:'en',lang1:'zh-CN',lang2:'fr',proxy:''})
    if (Object.keys(edits).length) install.updatePreferences(command, row.digest, values.revision, edits)
    const prefix = join(workspace, 'fixture-brew')
    const fixed = [
      { method: 'execFile', file: 'ps', args: ['-eo', 'pid,ppid,pcpu,rss,comm'], stdout: 'PID PPID %CPU RSS COMM\n900001 1 0.0 64 FixtureProcess\n' },
      { method: 'execSync', file: 'brew --prefix', args: [], stdout: prefix + '\n' },
      { method: 'execSync', file: `"${prefix}/bin/brew" --cache`, args: [], stdout: join(workspace, 'fixture-brew-cache') + '\n' },
      { method: 'exec', file: `${prefix}/bin/brew services list --json`, args: [], stdout: JSON.stringify([{ name: 'fixture-service', status: 'stopped', user: null, file: join(workspace, 'fixture-service.plist'), exit_code: null }]) },
    ]
    const queryURL=(sl,tl)=>'https://translate.google.com/translate_a/single?'+stringify({client:'dict-chrome-ex',sl,tl,hl:tl,dt:['at','bd','ex','ld','md','qca','rw','rm','ss','t'],ie:'UTF-8',oe:'UTF-8',otf:1,ssel:0,tsel:0,kc:7,q:'hello'});
    const httpResponses=[{url:'https://translate.google.com',body:"tkk:'"+Math.floor(Date.now()/3600000)+".123456'",contentType:'text/html'},
      {url:queryURL('en','zh-CN'),body:JSON.stringify([[['你好','hello',null,null,1]],null,'en',null,null,null,null,null,[['en']]]),contentType:'application/json',ignoreToken:true,tokenPrefix:'hello104101108108111'},
      {url:queryURL('zh-CN','en'),body:JSON.stringify([[['hello','hello',null,null,1]],null,'zh-CN',null,null,null,null,null,[['zh-CN']]]),contentType:'application/json',ignoreToken:true,tokenPrefix:'hello104101108108111'}];
    const fixturePaths = new Set(httpResponses.map(({ url }) => {
      const fixture = new URL(url)
      return fixture.origin + fixture.pathname
    }))
    save(join(workspace,'http-inputs.json'),httpResponses);
    const preload = join(workspace, 'preload.cjs'), wrapper = join(workspace, 'node-wrapper')
    const configuration = { journalRoot: workspace, processes: fixed, controlsSha256: sha(readFileSync(controls)) }
    save(join(workspace, 'controls-inputs.json'), configuration)
    writeFileSync(preload, `const fs=require('node:fs'),path=require('node:path');const root=${JSON.stringify(workspace)};const options=${JSON.stringify(fixed)};options.push({method:'spawn',file:path.join(process.env.TOCKTEAM_USER_RAYCAST_ASSETS,'compiled_raycast_swift','color-picker'),args:['pickColor'],stdout:'null\\n'});require(${JSON.stringify(controls)}).installControlledRuntime({journal:path.join(root,'controls-'+process.pid+'.jsonl'),processes:options,httpResponses:${JSON.stringify(httpResponses)}});`, { flag: 'wx', mode: 0o600 })
    const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"
    writeFileSync(wrapper, `#!/bin/sh\nexec ${quote(node)} --require ${quote(preload)} "$@"\n`, { flag: 'wx', mode: 0o700 })
    const owner = { webContentsId: 29 }, seen = []
    let manager
    const effect = (kind, value) => record.controlledEffects.push({ kind, value })
    manager = new UserRaycastManager({ install, runtime, nodePath: wrapper, artifact: join(repo, 'plugins/trusted-raycast/vendor/google-translate.tar'),
      appearanceForSession: () => 'dark', preferenceApplication: async () => fixtureApp,
      oauthCredentials: (origin, providerId, current) => install.oauthTokens('fixture-installation', providerId, origin.digest, { encrypt: value => Buffer.from(value).toString('base64'), decrypt: value => Buffer.from(value, 'base64').toString('utf8'), isAvailable: () => true }, current),
      applicationLookup: async (_owner, request) => { effect('application-read', request.kind); return request.kind === 'all' || request.kind === 'suitable' ? [fixtureApp] : request.kind === 'file-icon' ? null : fixtureApp },
      selectionReadForSession: () => async () => { effect('selected-text-read', 'hello fixture'); return 'hello' },
      copyText: async (_owner, text) => { effect('clipboard-copy', text) }, writeClipboard: async (_owner, value) => { effect('clipboard-write', value) },
      openWebURL: async (_owner, url) => { effect('open-url', url) }, openFile: async (_owner, path) => { effect('open-file', path) },
      closeMainWindow: async () => { effect('close-window', 'controlled') },
      presentHud: async (_owner, request) => { effect('HUD', request.title); return { closed: Promise.resolve(), close() {} } },
      onSession: () => { if (manager.childPid && !record.groups.includes(manager.childPid)) record.groups.push(manager.childPid) },
      onMessage: (_owner, message) => {
        if (seen.length < 96) seen.push(message)
        if (message.type === 'toast' && message.toastId && Number.isSafeInteger(message.toastRevision) && ['show','update','hide'].includes(message.toastOperation)) {
          queueMicrotask(() => { try { manager.send(owner, { sessionId: message.sessionId, revision: message.revision, eventId: 'toast-presentation', kind: 'toastApplied', toastId: message.toastId, toastRevision: message.toastRevision, toastOperation: message.toastOperation, disposition: 'applied' }) } catch (error) { record.errors.push(String(error)) } })
        }
      }, onError: (_owner, error) => { if (record.errors.length < 16) record.errors.push(String(error)) },
    })
    try {
      await manager.start(owner, undefined, row.digest, command)
      record.booted = true
      if (manager.childPid && !record.groups.includes(manager.childPid)) record.groups.push(manager.childPid)
      const noView = row.selectedCommands.find(item => item.command === command).mode === 'no-view'
      const deadline = Date.now() + (noView ? 10000 : 2500)
      while (Date.now() < deadline && (!noView || !seen.some(message => message.type === 'outcome' && message.eventId === 'run'))) await delay(50)
      record.projection = [...seen].reverse().find(message => message.type === 'ready' || message.type === 'patch')
      record.outcome = seen.find(message => message.type === 'outcome' && message.eventId === 'run')
      if(command==='translate'){
        const flat=node=>node?[node,...(node.children??[]).flatMap(flat)]:[],latest=()=>seen.findLast(message=>message.type==='ready'||message.type==='patch');
        let current=latest();await manager.send(owner,{sessionId:current.sessionId,revision:current.revision,eventId:'search',requestId:'query-hello',kind:'searchChanged',value:'hello'});
        const due=Date.now()+5000;while(Date.now()<due&&!flat(latest()?.root).some(node=>node.props?.title==='Copy Translation'&&node.props.actionEventId))await delay(25);
        current=latest();const action=flat(current?.root).find(node=>node.props?.title==='Copy Translation'&&node.props.actionEventId);assert.ok(action,'Translated rows must expose Copy Translation');
        manager.send(owner,{sessionId:current.sessionId,revision:current.revision,eventId:action.props.actionEventId,kind:'action'});
        const completed=Date.now()+5000;while(Date.now()<completed&&!seen.some(message=>message.type==='outcome'&&message.eventId===action.props.actionEventId))await delay(25);
        record.actionOutcome=seen.find(message=>message.type==='outcome'&&message.eventId===action.props.actionEventId);assert.equal(record.actionOutcome?.succeeded,true,record.actionOutcome?.message);record.projection=latest();
      }else assert.equal(record.outcome?.succeeded,true,record.outcome?.message);
      assert.ok(record.controlledEffects.some(e=>e.kind==='clipboard-copy'&&e.value==='你好'));assert.equal(record.errors.length,0);
    } catch (error) { record.failure = String(error) }
    finally {
      try { await manager.close(); record.managerClosed = true } catch (error) { record.cleanupFailure = String(error) }
      assert.equal(record.managerClosed, true, 'Manager cleanup failed')
      record.controlJournals = readdirSync(workspace).filter(name => /^controls-\d+\.jsonl$/u.test(name)).map(name => {
        const path = join(workspace, name), file = lstatSync(path)
        assert.ok(file.isFile() && !file.isSymbolicLink() && file.uid === process.getuid() && file.size <= 65536)
        const events = readFileSync(path, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
        assert.ok(events.every(event => event.kind !== 'network' || event.allowed === false || (event.allowed === true && event.method === 'undici.dispatch' && fixturePaths.has(event.path))), 'An unmocked network request was admitted')
        assert.ok(events.every(event => event.kind !== 'native' && event.method !== 'Worker' || event.allowed === false))
        return { name, events }
      })
      if (!record.failure) {
        assert.equal(record.controlJournals.length, 1, 'Each child needs a control journal')
        const matched = record.controlJournals[0].events.filter(event => event.kind === 'network' && event.allowed === true)
        for (const path of fixturePaths) assert.ok(matched.some(event => event.path === path), 'Expected Translate fixture was not observed')
      }
      record.messages = seen.map(({ root, ...message }) => message)
      validate(row)
      record.endedAt = new Date().toISOString(); save(join(workspace, 'run.json'), record)
      console.log(JSON.stringify({ folder, command, booted: record.booted, failure: record.failure, errors: record.errors, outcome: record.outcome?.succeeded, groups: record.groups, managerClosed: record.managerClosed }))
    }
  }
} else {
  assert.equal(process.argv[2], 'run-approved-test-data-' + proofSha)
  for (const row of admitted) validate(row)
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: repo, maxBuffer: 4 * 1024 * 1024 }).toString().split('\0').filter(Boolean)
  const outputs = execFileSync("/opt/homebrew/bin/rg", ['--files', '--hidden', '--no-ignore', 'dist'], { cwd: repo }).toString().trim().split('\n')
  const protectedFiles = [...new Set([...tracked, ...outputs].map(path => join(repo, path)))].filter(path => !lstatSync(path).isDirectory()).map(pin)
  protectedFiles.push(...[packageResultPath,packageProofPath,join(resources,'app.asar'),node,join(runtime,'api.mjs'),join(runtime,'child.mjs'),join(runtime,'applications-helper'),join(runtime,'menu-native.node'),controls,import.meta.filename,"/Users/taowang/Documents/Codex/2026-10-31/read/work/release-matrix-current-inputs-01.json","/Users/taowang/projects/tockteam/scripts/user-raycast-controlled-http.cjs"].map(pin))
  const root = mkdtempSync(join(repo, '.cache/raycast-real-runs.noindex-'))
  console.log(JSON.stringify({phase:'controlled-matrix-root',root,protectedFiles:protectedFiles.length}))
  const receipt = { root, sourceCheckpoint: execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(), startedAt: new Date().toISOString(), approval: { text: 'Run With Test Data (Recommended)', date: '2026-10-29', proofSha256: proofSha, scope: 'Nine reviewed outputs, twelve selected commands, controlled data/effects only; no real account or user-app/clipboard/process/service/Keychain/global input authority' }, protectedFiles, results: [], GUI: false }
  save(join(root, 'inputs.json'), receipt)
  const census = () => execFileSync('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,command='],{encoding:'utf8',timeout:5000}).split('\n').flatMap(line=>{const m=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u);return m?[{pid:Number(m[1]),parent:Number(m[2]),group:Number(m[3]),birth:m[4],command:m[5]}]:[]})
  const identity = row => `${row.pid}:${row.birth}`, securityBefore = new Set(census().filter(row=>/\/SecurityAgent(?:\s|$)/u.test(row.command)).map(identity))
  const cases = [{folder:'prepare',command:''},{folder:'google-translate',command:'instant-translate-copy'},{folder:'google-translate',command:'translate'}]
  let active, interrupted = false
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>{interrupted=true;active?.kill('SIGTERM')})
  try {
    for (const sample of cases) {
      assert.equal(interrupted,false)
      const workspace = sample.folder === 'prepare' ? root : join(root,sample.folder+'--'+sample.command)
      if (workspace !== root) mkdirSync(workspace,{mode:0o700})
      const observed = new Map(), start = Date.now(), step = { ...sample, workspace, cleanupPassed:false }
      active = spawn(node,[import.meta.filename,'worker',root,sample.folder,sample.command],{cwd:repo,env:{HOME:process.env.HOME,PATH:dirname(node)+':/usr/bin:/bin',TMPDIR:workspace,NODE_DISABLE_COMPILE_CACHE:'1'},detached:true,stdio:['ignore','pipe','pipe']})
      const child=active,closed=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}))})
      let output='',cleanup
      for(const stream of [child.stdout,child.stderr])stream.on('data',bytes=>output=(output+bytes.toString()).slice(-128*1024))
      const first=census().find(row=>row.pid===child.pid&&row.parent===process.pid&&row.group===child.pid)
      assert.ok(first);observed.set(identity(first),first)
      const inspect=()=>{const rows=census();collectMainDisplayProcesses(rows,observed);assert.ok(!rows.some(row=>/\/SecurityAgent(?:\s|$)/u.test(row.command)&&!securityBefore.has(identity(row))),'SecurityAgent appeared');assert.ok(!interrupted&&Date.now()-start<45000,'Runtime proof deadline or interrupt')}
      const stop=()=>cleanup??=(async()=>{await stopChildProcess(child,500,1000);for(let phase=0;phase<3;phase++){const remaining=collectMainDisplayProcesses(census(),observed);if(!remaining.length)return;for(const row of remaining)try{process.kill(row.pid,phase<2?'SIGTERM':'SIGKILL')}catch(error){if(error.code!=='ESRCH')throw error};await delay(phase<2?500:200)};assert.equal(collectMainDisplayProcesses(census(),observed).length,0)})()
      console.log(JSON.stringify({phase:'starting',root,...sample,workerPid:child.pid}))
      try{step.exit=await superviseMainDisplayCapture({inspect,stop,capture:()=>closed})}catch(error){step.failure=String(error);interrupted=true}
      finally{await stop();const rows=census();step.processTree=[...observed.values()];step.remainingOwned=collectMainDisplayProcesses(rows,observed);step.unownedMarkerMatches=rows.filter(row=>!observed.has(identity(row))&&row.command.includes(workspace));step.cleanupPassed=!step.remainingOwned.length&&!step.unownedMarkerMatches.length;writeFileSync(join(workspace,sample.folder==='prepare'?'prepare.log':'worker.log'),output,{flag:'wx',mode:0o600});if(existsSync(join(workspace,'run.json')))step.result=read(join(workspace,'run.json'));receipt.results.push(step);active=undefined}
      assert.ok(step.cleanupPassed)
      assert.ok(step.result || sample.folder==='prepare','A worker receipt must exist');assert.equal(step.exit?.code,0);assert.ok(!step.result?.failure,step.result?.failure)
      if(sample.folder==='prepare')assert.equal(step.exit.code,0,'Sealed package payload validation must pass')
      if (sample.folder !== 'prepare') {
        assert.equal(step.result.groups.length, 1, 'Expected each command child group')
        for (const group of step.result.groups) {
          assert.ok(step.processTree.some(actor => actor.pid === group && actor.group === group && actor.parent === first.pid), 'Expected child group was never observed under its worker')
        }
      }
      console.log(JSON.stringify({phase:'terminal',...sample,booted:step.result?.booted,failure:step.result?.failure??step.failure,actorsStopped:step.processTree.length}))
    }
  }catch(error){receipt.failure=String(error)}
  finally{for(const row of admitted)validate(row);receipt.outputsUnchanged=true;receipt.changedProtectedFiles=protectedFiles.filter(row=>JSON.stringify(pin(row.path))!==JSON.stringify(row));receipt.endedAt=new Date().toISOString();receipt.allAttemptsTerminal=receipt.results.length===cases.length&&receipt.results.every(row=>row.cleanupPassed);save(join(root,'result.json'),receipt);console.log(JSON.stringify({phase:'complete',root,allAttemptsTerminal:receipt.allAttemptsTerminal,changedProtectedFiles:receipt.changedProtectedFiles.length,failure:receipt.failure}))}
  if(receipt.failure||!receipt.allAttemptsTerminal||receipt.changedProtectedFiles.length)process.exitCode=1
}
