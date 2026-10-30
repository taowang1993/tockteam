import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { gzipSync, gunzipSync } from 'node:zlib'
import { join, dirname } from 'node:path'
import { collectMainDisplayProcesses } from '/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'

const repo='/Users/taowang/projects/tockteam',work='/Users/taowang/Documents/Codex/2026-10-29/r/work'
process.chdir(repo)
const build='.cache/raycast-build-menu-snapshot-20261030.noindex',pkg='.cache/raycast-private-mac-package.noindex-FmYNHg'
const desktop='.cache/raycast-menu-snapshot-desktop.noindex-qtTLSe',consumer='.cache/raycast-installed-proof.noindex-uXeX8U/transition.noindex'
const destination='.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build',output='/Users/taowang/Documents/Codex/2026-10-29/r/outputs/2026-10-30-menu-snapshot-mac-build'
const ledgerPath='.beads/reports/2026-10-17-raycast-compatibility-ledger.json',expectedLedger='adbeaceee50638872735546dfc4e2484e2bfaaaf6adab55a5b162bebdaafd4bb'
const head='2a431c53bad265363fb6fae7272794ead3a17e41',product='46463044b552bffca25803f39b0f391f91db3a82'
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=p=>fs.readFileSync(p),read=p=>JSON.parse(bytes(p)),json=v=>Buffer.from(JSON.stringify(v,null,2)+'\n')
const pin=p=>{const s=fs.lstatSync(p);assert.ok(s.isFile()&&!s.isSymbolicLink(),p);const b=bytes(p);return{path:p,bytes:b.length,sha256:sha(b)}}
const files=new Map(),archive=(name,p)=>{assert.ok(!files.has(name));files.set(name,bytes(p));return{original:pin(p),archived:name}}
assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),head)
assert.equal(execFileSync('git',['status','--porcelain','--untracked-files=all'],{encoding:'utf8'}).trim(),'')
assert.equal(pin(ledgerPath).sha256,expectedLedger)
const ledger=read(ledgerPath),originalLedger=structuredClone(ledger)
assert.equal(ledger.sourcePins.length,758);assert.equal(ledger.requirements.length,37)
for(const p of ledger.sourcePins)assert.equal(pin(p.path).sha256,p.sha256,p.path)
assert.equal(ledger.goal.complete,false);assert.equal(ledger.goal.requirementAuditComplete,false)
assert.equal(Object.keys(ledger.verification).length,270)

const beforeBytes=bytes(build+'/before.json'),afterBytes=bytes(build+'/after.json'),before=JSON.parse(beforeBytes),after=JSON.parse(afterBytes),built=read(build+'/build1.json')
assert.equal(after.head,head);assert.equal(before.head,head);assert.equal(after.inputs.length,2489)
assert.deepEqual(after.inputs,before.inputs);assert.deepEqual(built.inputs,after.inputs);assert.deepEqual(built.dist,after.dist)
assert.equal(after.dist.filter(p=>p.sha256).length,205);assert.equal(after.stage.length,292383)
assert.deepEqual(after.stage,before.stage);assert.deepEqual(after.changedStage,[]);assert.deepEqual(after.removedStage,[])
assert.deepEqual(after.node,before.node)
const old=new Map(before.dist.map(p=>[p.path,p])),changed=after.dist.filter(p=>JSON.stringify(p)!==JSON.stringify(old.get(p.path))).map(p=>p.path)
const afterPaths=new Set(after.dist.map(p=>p.path)),removed=before.dist.filter(p=>!afterPaths.has(p.path)).map(p=>p.path)
assert.deepEqual(removed,[]);assert.equal(after.dist.length,223);assert.equal(before.dist.length,223)
assert.deepEqual(changed,['dist/main.js','dist/main.js.map'])
for(const p of [...after.inputs,...after.dist])if(p.sha256)assert.equal(pin(p.path).sha256,p.sha256,p.path)
assert.equal(pin('.stage/node-runtime/bin/node').sha256,after.node.sha256)
const compressed=gzipSync(afterBytes);assert.deepEqual(gunzipSync(compressed),afterBytes);files.set('build-after.json.gz',compressed)
const reconstructedBefore={head:after.head,inputs:after.inputs,dist:before.dist,stage:after.stage,node:after.node}
assert.deepEqual(json(reconstructedBefore),beforeBytes)
const phases=['before','build1','stage','after','package'].map(phase=>{
  const r=read(build+'/'+phase+'-result.json');assert.equal(r.childClosed,true);assert.equal(r.processCleanupPassed,true);assert.deepEqual(r.remainingOwned,[]);assert.deepEqual(r.unownedMarkerMatches,[])
  assert.equal(r.terminal.code,phase==='package'?1:0);assert.equal(r.cleanupPassed,phase!=='package')
  return{phase,result:archive(phase+'-result.json',build+'/'+phase+'-result.json'),log:archive(phase+'.log',build+'/'+phase+'.log'),actorsStopped:r.observed.length}
})
const reconciliation=read(build+'/package-reconciliation.json'),creator=read(pkg+'/result.json'),packageCleanup=read(build+'/package-tmp-cleanup.json'),packageFailure=read(build+'/package-result.json')
assert.equal(pin(build+'/package-reconciliation.json').sha256,'231e2af41c54a3d6ea204ee98fc8db0e8760336a912aa25d0254aeeda7ddb0b1')
assert.equal(reconciliation.admissionPassed,true);assert.equal(reconciliation.head,head);assert.equal(creator.built,true);assert.equal(creator.installed,false)
assert.equal(pin(pkg+'/result.json').sha256,'f4f0f4ba27d421dc436eb29a77472ed61df7a6afc323de1971e57d9bdc26d141')
for(const [path,record]of [[build+'/package-result.json',reconciliation.originalWrapperFailure],[build+'/package-tmp-cleanup.json',reconciliation.subsequentTemporaryCleanup]]){
  const current=pin(path);assert.equal(join(repo,current.path),record.path);assert.equal(current.bytes,record.bytes);assert.equal(current.sha256,record.sha256)
}
for(const k of ['path','dev','ino','uid'])assert.equal(packageCleanup.rootIdentity[k],packageFailure.tmpIdentity[k])
assert.equal(packageCleanup.subsequentTemporaryCleanupPassed,true);assert.equal(fs.existsSync(packageCleanup.rootIdentity.path),false)

const outer=read(desktop+'/desktop-supervisor-result.json'),post=read(desktop+'/post-interruption-verification.json')
assert.match(outer.failure,/SecurityAgent appeared during proof/);assert.equal(outer.childClosed,true);assert.equal(outer.processCleanupPassed,true);assert.equal(outer.cleanupPassed,false)
assert.equal(outer.inputSealFailure,undefined);assert.equal(outer.ownerRootFailure,undefined);assert.equal(outer.observed.length,141)
assert.equal(outer.consumerTerminal,undefined);assert.equal(fs.existsSync(consumer+'/result.json'),false)
assert.deepEqual(bytes(desktop+'/desktop-inputs-before.json'),bytes(desktop+'/desktop-inputs-after.json'))
assert.equal(post.subsequentTemporaryCleanupPassed,true);assert.equal(post.filesDeleted,0);assert.equal(post.protectedFiles.count,4828);assert.deepEqual(post.protectedFiles.changed,[])
for(const k of ['path','dev','ino','uid'])assert.equal(post.rootIdentity[k],outer.tmpIdentity[k])
assert.equal(fs.existsSync(post.rootIdentity.path),false)
const protectedFiles=read(consumer+'/protected-files.json')
for(const p of protectedFiles)assert.equal(pin(p.path).sha256,p.sha256,p.path)
const census=execFileSync('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,command='],{encoding:'utf8',timeout:5000,env:{...process.env,LC_ALL:'C'}}).split('\n').flatMap(l=>{const m=l.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u);return m?[{pid:+m[1],parent:+m[2],group:+m[3],birth:m[4],command:m[5]}]:[]})
const observed=new Map(outer.observed.map(row=>[`${row.pid}:${row.birth}`,row]))
assert.deepEqual(collectMainDisplayProcesses(census,observed),[])
assert.deepEqual(census.filter(row=>[join(repo,desktop),join(repo,consumer)].some(p=>row.command.includes(p))),[])
const captures=['packaged-command-inputs.png','packaged-actions-open.png','packaged-command-handoff.png','packaged-command-reopened.png']
assert.deepEqual(fs.readdirSync(consumer+'/unpublished').sort(),[...captures].sort())
const capturePins=captures.map(name=>{const b=bytes(consumer+'/unpublished/'+name);assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(b.readUInt32BE(16),3024);assert.equal(b.readUInt32BE(20),1898);return{...archive(name,consumer+'/unpublished/'+name),pixels:[3024,1898],partialFailedRun:true,finalCaptureMetadataUnavailable:true}})
for(const index of [1,2]){const r=read(consumer+`/native-load-${index}.json`);assert.equal(r.succeeded,true);assert.equal(r.constructorClosed,true);assert.equal(r.visibleMenuCreated,false);assert.equal(r.globalInputPosted,false)}
const raw=[]
for(const name of ['owner.json','prior-state-admission.json','build1-admission.json','package-reconciliation.json','package-tmp-cleanup.json'])raw.push(archive('build-'+name,build+'/'+name))
for(const name of ['result.json','inputs.json','runtime-links.json'])raw.push(archive('creator-'+name,pkg+'/'+name))
for(const name of ['owner.json','desktop-supervisor-result.json','desktop-inputs-before.json','post-interruption-verification.json','desktop.log'])raw.push(archive(name,desktop+'/'+name))
for(const name of ['protected-files.json','native-load-1.json','native-load-2.json','placement-1.json','placement-2.json'])raw.push(archive(name,consumer+'/'+name))
const helper=join(work,'publish-directory-exclusive-20261030.py'),helperPin=pin(helper)
const exclusiveChecks=read(join(work,'exclusive-directory-publication-check-20261030.json'));assert.equal(exclusiveChecks.helperSha256,helperPin.sha256);assert.equal(exclusiveChecks.newDestinationPublished,true);assert.equal(exclusiveChecks.ownedFixtureRemoved,true);assert.equal(exclusiveChecks.cases.length,4);assert.ok(exclusiveChecks.cases.every(c=>c.exit!==0&&c.destinationPreserved===true))
const drivers=['raycast-build-menu-snapshot-20261030.mjs','raycast-build-menu-snapshot-20261030-supervisor.mjs','reconcile-menu-snapshot-package-20261030.mjs','raycast-menu-snapshot-desktop-supervisor-20261030.mjs','publish-directory-exclusive-20261030.py','publish-menu-snapshot-build-20261030.mjs'].map(name=>archive(name,join(work,name)))
raw.push(archive('ownership-comparison.json',join(work,'menu-snapshot-generated-ownership-check-20261030.json')))
raw.push(archive('inspection-process-census.json',join(work,'menu-snapshot-inspection-process-census-20261030.json')))
raw.push(archive('supervisor-fault-proof.json',join(work,'build-supervisor-census-fault-52AVFv/proof.json')))
raw.push(archive('exclusive-directory-publication-check.json',join(work,'exclusive-directory-publication-check-20261030.json')))
const proof={schemaVersion:1,recordedAt:new Date().toISOString(),productSourceCheckpoint:product,executionCheckpoint:head,fullGoalComplete:false,requirementAuditComplete:false,
  build:{before:pin(build+'/before.json'),after:pin(build+'/after.json'),afterArchive:'build-after.json.gz',beforeReconstruction:{format:'JSON.stringify({head:after.head,inputs:after.inputs,dist:beforeDist,stage:after.stage,node:after.node},null,2)+newline',beforeDist:before.dist},inputs:2489,outputs:205,changedOutputs:changed,stageEntries:292383,stageUnchanged:true,phases,actorsStopped:phases.reduce((n,p)=>n+p.actorsStopped,0),reproducibilityRebuild:false},
  package:{creatorSucceeded:true,originalWrapperPassed:false,staticAdmissionPassed:true,creatorResult:pin(pkg+'/result.json'),reconciliation:pin(build+'/package-reconciliation.json'),bundle:creator.bundle,systemInstallation:false,dependencyTreeSealedAtExecution:false},
  desktop:{originalPass:false,consumerFinalResultPresent:false,failure:'New SecurityAgent process detected; matched row and poll time were not recorded',causeKnown:false,userReportedVisiblePrompt:false,actorsStopped:141,originalCleanupPassed:false,subsequentTemporaryCleanupPassed:true,protectedFileCount:4828,protectedChanged:0,inputSealsEqual:true,raw,partialCaptures:capturePins,allFourVisuallyInspectedByParent:true,retainedCopiesAndProfileInventoryVerified:false,finalCopyRemovalAndProfilePreservationVerified:false},drivers,
  confirmedNewProductFindings:0,existingProductIssue:'tockteam-qwzg.8.13.8.1.9',remainingLargestUninstrumentedGapMs:735.3236670000479,
  qualifications:['The creator result and read-only byte admission validate an existing artifact; the original wrapper remains a failed attempt.','Partial PNGs are preserved as failed-run evidence; their complete capture metadata, runtime error arrays and consumer final result are unavailable.','Native ABI construction/close is unused and proves no visible menu, physical input or accessibility behavior.','No system app install, real-provider/account success, native popup acceptance, full requirement acceptance or goal completion is claimed.','The prior read-only inspection scan lost its original tool-close metadata. A subsequent fresh census found no matching process; historical handle closure remains unattested.']}
files.set('proof.json',json(proof))
let report=bytes(join(work,'menu-snapshot-build-report-draft-20261030.md')).toString('utf8')
report=report.replace('**Draft — October 30, 2026**','October 30, 2026')
report=report.replace('## Findings and Completion\n\n','## Findings and Completion\n\nTotal confirmed findings: **2**: one existing product issue and one verification-tool defect. New confirmed product defects: **0**.\n\n')
report=report.replace('No new confirmed product defects arose', '2. **P2 — The one-time package wrapper asserted an unfiltered dist tree.** Path: `raycast-build-menu-snapshot-20261030.mjs`. The assertion rejects the intended npm projection after package creation. Its failed result is retained; separate read-only reconciliation validates the existing artifact. The original driver remains unsuitable for reuse until corrected.\n\nNo new confirmed product defects arose')
report+='\nThe proof and raw receipts in this directory preserve both original failures and separate follow-up verification. The compressed full after-build snapshot and before-dist rows reconstruct the exact before snapshot. Final app-copy removal and profile preservation are unverified; no further app-copy or profile cleanup was attempted by this publisher. The security-service cause is unknown, and no automatic app rerun was made.\n\n[Proof](proof.json). The four PNGs are partial failed-run evidence, not accepted canonical captures. Full native, fidelity, provider, release and human gates remain open.\n\nThe current compatibility checkpoint is [compatibility-ledger.json](compatibility-ledger.json), a new version with the prior ledger hash recorded. The preceding central ledger remains unchanged. Parent and independent review applied all three review references; no additional app run was made for this publication.\n'
files.set('report.md',Buffer.from(report))
const proofHash=sha(files.get('proof.json')),reportHash=sha(files.get('report.md'))
ledger.verification.menuSnapshotCurrentMacBuild={checkpoint:head,productSourceCheckpoint:product,report:destination+'/report.md',proof:destination+'/proof.json',proofSha256:proofHash,reportSha256:reportHash,inputs:2489,outputs:205,changedOutputs:changed,stageEntries:292383,creatorPackageBuilt:true,originalPackageWrapperPassed:false,staticByteAdmissionPassed:true,desktopAttemptPassed:false,desktopActorsStopped:141,consumerFinalResultPresent:false,subsequentTemporaryCleanupPassed:true,fullAcceptance:false}
ledger.checkpoint='October 30: source 46463044 is now compiled at execution HEAD2a431c53 into205 outputs, with2489stableinputs and292383unchanged stage entries. The private Mac package creator succeeded and exact static byte reconciliation passed; its original wrapper failed an overbroad full-dist assertion, preserved in evidence. The disposable-installed Desktop attempt reached four partial captures but stopped on SecurityAgent detection; user saw no prompt and cause is unknown. All141observed actors stopped,4828protectedfiles and input seals unchanged; original cleanupfalse and subsequent identity-checked empty-TMP cleanup recorded separately. No consumer final pass or full native/provider/release/human acceptance. The residual735.324ms P2,37groups/131clauses and full-goal/audit false remain.'
ledger.goal.toolStatus='active'
ledger.requirements.find(r=>r.id==='final-product-gates').menuSnapshotCurrentMacBuild={report:destination+'/report.md',privatePackageBuilt:true,staticAdmission:true,desktopAttemptPassed:false,systemInstallation:false,fullAcceptance:false}
assert.deepEqual(ledger.sourcePins,originalLedger.sourcePins);assert.equal(ledger.requirements.length,37);assert.equal(ledger.goal.complete,false);assert.equal(ledger.goal.requirementAuditComplete,false)
ledger.precedingLedger={path:ledgerPath,sha256:expectedLedger,scope:'New complete version; the preceding file is preserved unchanged'}
const ledgerBytes=json(ledger);files.set('compatibility-ledger.json',ledgerBytes)
const artifactStage=fs.mkdtempSync(join(dirname(destination),'.menu-snapshot-build-artifact-')),outputStage=fs.mkdtempSync(join(dirname(output),'.menu-snapshot-build-output-'))
for(const stage of [artifactStage,outputStage])for(const[name,b]of files){fs.writeFileSync(join(stage,name),b,{flag:'wx',mode:0o600});assert.deepEqual(bytes(join(stage,name)),b)}
const journalPath=join(work,'menu-snapshot-build-publication-prepared-20261030.json'),journal={state:'prepared',destination,output,artifactStage,outputStage,originalLedgerSha256:expectedLedger,newLedgerSha256:sha(ledgerBytes),files:Object.fromEntries([...files].map(([n,b])=>[n,{bytes:b.length,sha256:sha(b)}])),recovery:'Use exclusive same-parent directory publication only. Never overwrite unexpected targets. The new ledger travels inside each complete directory; the preceding central ledger is not mutated.'}
fs.writeFileSync(journalPath,json(journal),{flag:'wx',mode:0o600})
assert.equal(pin(ledgerPath).sha256,expectedLedger);assert.equal(fs.existsSync(destination),false);assert.equal(fs.existsSync(output),false)
const exclusive=(source,target)=>{assert.equal(pin(helper).sha256,helperPin.sha256);const result=JSON.parse(execFileSync('/opt/homebrew/bin/uv',['run','--offline','--no-project','--no-config','--no-python-downloads','--python','/usr/bin/python3',helper,source,target],{encoding:'utf8',timeout:15000}));assert.equal(result.exclusive,true);assert.equal(pin(helper).sha256,helperPin.sha256);return result}
const artifactPublication=exclusive(artifactStage,destination);assert.equal(pin(ledgerPath).sha256,expectedLedger)
let outputPublished=false,outputFailure
try{exclusive(outputStage,output);for(const[name,b]of files)assert.deepEqual(bytes(join(output,name)),b);outputPublished=true}catch(error){outputFailure=String(error)}
const result={state:'core-published',destination,output,outputPublished,...(outputFailure?{outputFailure}:{}),proofHash,reportHash,artifactPublication,precedingLedgerUnchanged:pin(ledgerPath).sha256===expectedLedger,newLedgerPath:destination+'/compatibility-ledger.json',newLedgerSha256:sha(ledgerBytes),verificationEntries:Object.keys(ledger.verification).length,files:files.size,archivedBytes:[...files.values()].reduce((n,b)=>n+b.length,0)}
fs.writeFileSync(join(work,'menu-snapshot-build-publication-result-20261030.json'),json(result),{flag:'wx',mode:0o600});console.log(JSON.stringify(result))
if(!outputPublished)process.exitCode=1
