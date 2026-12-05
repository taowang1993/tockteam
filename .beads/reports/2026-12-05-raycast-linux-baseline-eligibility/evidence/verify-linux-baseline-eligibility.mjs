import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root=import.meta.dirname
const repo='/Users/taowang/projects/tockteam'
const product='1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07'
const expectedHead='e1d769e2272787424498f895c0530846eecdad81'
const topic='8fe89604b45b3f0ad54283294f446f213e77ee50'
const git=(...args)=>execFileSync('/usr/bin/git',['--no-optional-locks',...args],{cwd:repo,maxBuffer:8*1024*1024})
const sha=bytes=>hash('sha256',bytes)
const description=(path,bytes)=>({path,bytes:bytes.length,sha256:sha(bytes)})
const show=(commit,file)=>git('show',commit+':'+file)
const json=value=>Buffer.from(JSON.stringify(value,null,2)+'\n')
const [inputPath,expectedInput]=process.argv.slice(2)
assert.equal(git('rev-parse','HEAD','refs/heads/codex/raycast-ime-search').toString().trim(),expectedHead+'\n'+topic)
assert.equal(git('status','--porcelain=v1','--untracked-files=all').length,0)
assert.equal(realpathSync(inputPath),inputPath);assert.equal(dirname(inputPath),root)
const input=readFileSync(inputPath)
assert.equal(sha(input),expectedInput)
const evidence=JSON.parse(input)
const previous=evidence.remote.head.commit
assert.equal(evidence.remote.head.branch,'main')
assert.equal(evidence.remote.workflow.id,360984583)
assert.equal(evidence.remote.workflow.state,'active')
assert.equal(evidence.listed.nextPage,false)
assert.equal(evidence.listed.runs.length,2)
assert.deepEqual(evidence.listed.runs.map(x=>x.id).sort(),[35337301769,35339263744])
const pinnedModules=['scripts/launcher-packaged-smoke.mjs','scripts/launcher-installed-smoke.mjs','scripts/check-installed-baseline-run.mjs','scripts/check-installed-report.mjs','scripts/ueli/desktop-release-contract.json']
const sources=pinnedModules.map(path=>{
  const bytes=show(product,path)
  assert.deepEqual(readFileSync(join(repo,path)),bytes)
  return description(path,bytes)
})
const {inspectPackage}=await import(pathToFileURL(join(repo,pinnedModules[0])))
const {assertPackageParity}=await import(pathToFileURL(join(repo,pinnedModules[1])))
const {validateInstalledBaselineRun}=await import(pathToFileURL(join(repo,pinnedModules[2])))
const {inspectInstalledReport}=await import(pathToFileURL(join(repo,pinnedModules[3])))

const signed='/private/var/tmp/tockteam-artwork-warning-package.noindex-cgyLdv/package/signed-package.json'
const signedBytes=readFileSync(signed), candidate=JSON.parse(signedBytes)
assert.equal(sha(signedBytes),'9a2cfaff14ecad9443ab0638fcd3dd0e9a09413834841c1f134d2b5963dd3a97')
assert.equal(candidate.product,product)
assert.equal(candidate.archive.sha256,'4f3a63a57705e28fbd7e56ba682e17f22c9ed18cb6129c821be4f47d4e7a784f')
assert.equal(sha(readFileSync(candidate.archive.path)),candidate.archive.sha256)
const app=candidate.app
const executable=join(app,'Contents/MacOS/TockTeam Desktop')
const inventory=await inspectPackage(app,{key:'mac'},{executable,staticOnly:true})
assert.equal(inventory.appPath,candidate.archive.path)
assert.equal(inventory.assetCount,66)
assert.equal(inventory.node.executed,false)
assert.equal(inventory.assetsVerified,true)
assert.equal(inventory.noticesVerified,true)

const sourceFiles=['.github/workflows/tocklauncher-installed.yml','scripts/check-installed-baseline-run.mjs','scripts/check-installed-report.mjs',
  'scripts/launcher-installed-smoke.mjs','scripts/ueli/desktop-release-contract.json','assets/tockteam-logo.svg','package.json']
const shared=sourceFiles.map(file=>{
  const original=show(previous,file)
  assert.deepEqual(original,show(product,file),file)
  return description(file,original)
})
const assetInspector=source=>{
  const start=source.indexOf('async function assertArchiveInventory('),end=source.indexOf('\nexport async function inspectExtraResources(',start)
  assert.ok(start>=0&&end>start)
  return source.slice(start,end)
}
const assetGate=assetInspector(show(product,pinnedModules[0]).toString())
assert.equal(assetInspector(show(previous,pinnedModules[0]).toString()),assetGate)
const logoRule="copyFileSync(join(root, 'assets', 'tockteam-logo.svg'), join(dist, 'launcher-assets', 'tockteam-logo.svg'))"
for (const revision of [previous, product]) assert.ok(show(revision,'scripts/build.mjs').toString().includes(logoRule))
assert.match(assetGate, /dist\/launcher-assets\/tockteam-logo\.svg/u)
assert.match(assetGate, /assert\.equal\(launcherAssets\.length, expectedAssets\.length/u)
const workflow=show(previous,'.github/workflows/tocklauncher-installed.yml').toString()
assert.equal((workflow.match(/^    if: \$\{\{ !inputs\.bootstrap_linux_prior \}\}$/gmu)??[]).length,2)
assert.match(workflow,/if: \$\{\{ !inputs\.bootstrap_linux_prior \}\}\n\s+shell: bash\n\s+env:\n\s+GH_TOKEN:/u)
assert.match(workflow,/tocklauncher-installed-linux-x64-\$\{\{ github\.run_id \}\}/u)
const checkBlock=workflow.split('      - name: Validate Baseline Selection\n')[1].split('      - name: Check out repository')[0]
const condition=checkBlock.split('        run: |\n')[1].trimEnd().split('\n').map(line=>line.slice(10)).join('\n')
assert.equal(condition,[
  'set -euo pipefail','if [ "$BOOTSTRAP_PRIOR" = true ]; then','  test -z "$PRIOR_RUN_ID"','else','  [[ "$PRIOR_RUN_ID" =~ ^[0-9]+$ ]]','fi',
].join('\n'))
const selectionCases=[
  {bootstrap:true,prior:'',admitted:true},{bootstrap:true,prior:'35339263744',admitted:false},
  {bootstrap:false,prior:'',admitted:false},{bootstrap:false,prior:'35339263744',admitted:true},
].map(test=>{
  const checked=spawnSync('/bin/bash',['-c',condition],{env:{PATH:'/usr/bin:/bin',BOOTSTRAP_PRIOR:String(test.bootstrap),PRIOR_RUN_ID:test.prior},encoding:'utf8',timeout:5000})
  assert.equal(checked.signal,null)
  assert.equal(checked.status===0,test.admitted)
  return {...test,status:checked.status}
})

const comparisons=evidence.candidates.map(({id,report,artifact,workflow:run,uploads})=>{
  assert.equal(validateInstalledBaselineRun({conclusion:run.conclusion,event:run.event,workflowDatabaseId:run.workflow_id},360984583),true)
  assert.equal(run.head_sha,report.sourceCommit)
  assert.equal(artifact.workflow_run.head_sha,report.sourceCommit)
  assert.equal(artifact.workflow_run.id,id)
  assert.equal(artifact.name,'tocklauncher-installed-linux-x64-'+id)
  assert.equal(artifact.expired,false)
  assert.match(artifact.digest,/^sha256:[a-f0-9]{64}$/u)
  assert.ok(uploads.some(x=>x.includes('Artifact ID is '+artifact.id)&&x.includes(String(artifact.size_in_bytes))))
  assert.deepEqual([report.platform,report.architecture,report.version],['linux','x64',inventory.version])
  assert.equal(basename(report.installed.deb.artifact),'TockTeam-Desktop-0.1.14-amd64.deb')
  assert.equal(report.installed.deb.package.assetCount,65)
  assert.equal(report.installed.deb.package.assetsVerified,true)
  assert.equal(report.installed.deb.package.productName,inventory.productName)
  assert.equal(report.installed.deb.package.appId,inventory.appId)
  assert.ok(!show(report.sourceCommit,'scripts/build.mjs').toString().includes(logoRule))
  let rejection
  try { assertPackageParity({...inventory,version:report.version},report.installed.deb.package) }
  catch(error) {
    assert.equal(error.code,'ERR_ASSERTION')
    assert.match(error.message,/installed launcher asset count drifted/u)
    assert.deepEqual([error.actual,error.expected],[65,66])
    rejection={message:error.message,actual:error.actual,expected:error.expected}
  }
  assert.ok(rejection)
  const reportResult=inspectInstalledReport(report,{platform:'linux',architecture:'x64',appId:inventory.appId,
    productName:inventory.productName,sourceCommit:report.sourceCommit,version:report.version})
  const expectedAssetFailure=reportResult.failures.filter(failure=>failure==='post-install launcher asset inventory is incomplete')
  assert.ok(expectedAssetFailure.length>0)
  if(id===35339263744){
    const archived=JSON.parse(show(topic,'scripts/ueli/evidence/installed-linux.json'))
    assert.deepEqual(report,archived,'Hosted report differs from the checked-in historical copy')
  }
  return {id,sourceCommit:report.sourceCommit,archivedName:basename(report.installed.deb.artifact),assetCount:report.installed.deb.package.assetCount,
    workflowIdentityAdmitted:true,artifact:{id:artifact.id,name:artifact.name,bytes:artifact.size_in_bytes,digest:artifact.digest,expiresAt:artifact.expires_at},
    rejection,reportAssetFailureCount:expectedAssetFailure.length,eligibleForCurrentRollback:false,packageInstalledInThisVerification:false,
    previouslyProvedRollback:report.installed.deb.rollback.mechanism==='reinstall-preserved-prior-deb'}
})

const result={schema:'tockteam-current-linux-baseline-eligibility/v1',product,topic,sourcePins:sources,
  package:{receipt:description(signed,signedBytes),archive:candidate.archive,inventory:{appId:inventory.appId,productName:inventory.productName,version:inventory.version,
    assetCount:inventory.assetCount,assetsVerified:inventory.assetsVerified,noticesVerified:inventory.noticesVerified},staticOnly:true},
  hostedCandidates:comparisons,currentEligibleCount:0,
  preparedBootstrap:{ref:'main',observedCommit:previous,workflow:evidence.remote.workflow,
    input:{bootstrap_linux_prior:true,linux_prior_run_id:''},launcherAssetCount:66,newAsset:'dist/launcher-assets/tockteam-logo.svg',
    sharedPackageContract:shared,assetInspectionSha256:sha(assetGate),selectionCases,linuxOnly:true,dispatchStarted:false,fullRollbackProof:false},
  fullyVerifiedInstalledRelease:false,newSignedBinaryBuilt:false}
const target=join(root,'eligibility-readback.json')
assert.ok(!existsSync(target))
const bytes=json(result)
writeFileSync(target,bytes,{mode:0o600,flag:'wx',flush:true})
console.log(JSON.stringify({readback:description(target,bytes),assetCount:inventory.assetCount,rejected:comparisons.map(({id,assetCount})=>({id,assetCount})),
  checkedBootstrap:previous,workflowInputsValidated:selectionCases.length,packagesInstalled:0,hostedWorkStarted:false}))
