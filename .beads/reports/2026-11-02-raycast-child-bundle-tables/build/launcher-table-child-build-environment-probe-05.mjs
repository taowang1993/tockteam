import assert from 'node:assert/strict'
const expected={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',ESBUILD_WORKER_THREADS:'0',ESBUILD_MAX_BUFFER:'65536',TMPDIR:'/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-02.noindex/tmp',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const keys=Object.keys(process.env).sort(),want=Object.keys(expected).sort()
assert.ok(keys.length===want.length&&keys.every((key,i)=>key===want[i]),'Unexpected environment key set')
for(const key of want)assert.ok(process.env[key]===expected[key],'Environment value changed: '+key)
assert.equal(process.version,'v24.20.0')
console.log(JSON.stringify({metadataEnvironmentProbe:true,exactEnvironmentMatched:true,keys,compilerOrBuilderImported:false,profileRootCreated:false}))
