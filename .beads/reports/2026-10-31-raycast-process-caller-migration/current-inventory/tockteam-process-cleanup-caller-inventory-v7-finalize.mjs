import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import ts from '/Users/taowang/projects/tockteam/node_modules/typescript/lib/typescript.js'
const repo='/Users/taowang/projects/tockteam', inPath='/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-process-cleanup-caller-inventory-v7-20261031.json'
const base=JSON.parse(fs.readFileSync(inPath,'utf8')), childMods=new Set(['node:child_process','child_process'])
const lit=n=>ts.isStringLiteralLike(n)||ts.isNoSubstitutionTemplateLiteral(n)?n.text:undefined, txt=n=>n?.getText()??''
function addImportMetadata(row){const full=path.join(repo,row.file), source=fs.readFileSync(full,'utf8'), kind=/\.tsx$/.test(full)?ts.ScriptKind.TSX:/\.(mjs|mts|js|cjs|jsx)$/.test(full)?ts.ScriptKind.JS:ts.ScriptKind.TS,sf=ts.createSourceFile(full,source,ts.ScriptTarget.Latest,true,kind), child={}, helper={}
 for(const st of sf.statements)if(ts.isImportDeclaration(st)&&!st.importClause?.isTypeOnly){const mod=lit(st.moduleSpecifier),c=st.importClause;if(!c)continue;if(childMods.has(mod)){if(c.name)child[c.name.text]='*namespace*';const b=c.namedBindings;if(b&&ts.isNamespaceImport(b))child[b.name.text]='*namespace*';if(b&&ts.isNamedImports(b))for(const x of b.elements)if(!x.isTypeOnly)child[x.name.text]=x.propertyName?.text??x.name.text}if(mod?.includes('trusted-raycast-process')||mod?.includes('user-raycast-process')){const b=c.namedBindings;if(b&&ts.isNamedImports(b))for(const x of b.elements)if(!x.isTypeOnly)helper[x.name.text]=x.propertyName?.text??x.name.text}}
 function visit(n){if(ts.isVariableDeclaration(n)&&n.initializer){const init=n.initializer;if(ts.isCallExpression(init)&&ts.isIdentifier(init.expression)&&init.expression.text==='require'&&childMods.has(lit(init.arguments[0]))){if(ts.isIdentifier(n.name))child[n.name.text]='*namespace*';else if(ts.isObjectBindingPattern(n.name))for(const x of n.name.elements){const k=x.propertyName?(ts.isIdentifier(x.propertyName)?x.propertyName.text:lit(x.propertyName)):x.name.text;if(ts.isIdentifier(x.name)&&k)child[x.name.text]=k}}else if(ts.isIdentifier(n.name)&&ts.isPropertyAccessExpression(init)&&ts.isCallExpression(init.expression)&&ts.isIdentifier(init.expression.expression)&&init.expression.expression.text==='require'&&childMods.has(lit(init.expression.arguments[0])))child[n.name.text]=init.name.text;else if(ts.isObjectBindingPattern(n.name)&&ts.isIdentifier(init)&&child[init.text]==='*namespace*')for(const x of n.name.elements){const k=x.propertyName?(ts.isIdentifier(x.propertyName)?x.propertyName.text:lit(x.propertyName)):x.name.text;if(ts.isIdentifier(x.name)&&k)child[x.name.text]=k}}
ts.forEachChild(n,visit)}visit(sf)
 row.imports={childProcess:child,sharedProcessHelper:helper}
 const overrides=row.processApiOverrides??[];row.localProcessApiStub=overrides.some(x=>x.target==='process.kill')
 for(const c of row.processKillCalls??[]){if(row.localProcessApiStub)c.classification='local-test-stub-call';else if(c.signalZero&&c.assertionKind==='assert.throws'&&c.assertsESRCH)c.classification=c.negativeTarget?'raw-retired-process-group-assertion':'raw-retired-process-assertion';else if(c.signalZero&&c.assertionKind==='assert.doesNotThrow')c.classification='raw-liveness-assertion';else if(c.signalZero)c.classification='raw-zero-signal-probe-or-poll';else c.classification=c.negativeTarget?'raw-negative-group-signal':'raw-positive-pid-signal'}
 for(const c of row.sharedProcessHelperCalls??[]){if(c.resolved==='stopOwnedChild'&&c.args[2]==='true'){if(Object.values(helper).includes('spawnOwnedChild')||row.sharedProcessHelperCalls.some(x=>x.resolved==='trackOwnedChild'))c.ownership='shared-spawn-or-explicitly-tracked';else if(Object.values(child).some(x=>x==='spawn'||x==='fork'||x==='exec'||x==='execFile'))c.ownership='same-file-raw-child-process-spawn; verify registration';else c.ownership='parameter-or-upstream-handle; trace to its creator'}}
 return row
}
base.files=base.files.map(addImportMetadata)
base.method += ' Import binding maps were added for named/default/namespace/require aliases. Signal-zero calls are classified as direct raw process/group assertions, liveness probes, polls, or local stubs; direct group-stop calls are tagged by same-file spawn wrapper evidence. Inline strings/templates are not recursively treated as host AST; their fixture command snippets remain out-of-scope unless separately listed in notes.'
base.counts.testProcessKillCalls=base.files.filter(x=>x.file.startsWith('tests/')).reduce((n,x)=>n+(x.processKillCalls?.length??0),0)
base.counts.testSignalZeroProbes=base.files.filter(x=>x.file.startsWith('tests/')).reduce((n,x)=>n+(x.processKillCalls??[]).filter(c=>c.signalZero).length,0)
base.counts.testAssertEsrcRetiredProbes=base.files.filter(x=>x.file.startsWith('tests/')).reduce((n,x)=>n+(x.processKillCalls??[]).filter(c=>c.classification?.startsWith('raw-retired-')).length,0)
base.counts.testRawGroupStopCalls=base.files.filter(x=>x.file.startsWith('tests/')).reduce((n,x)=>n+(x.sharedProcessHelperCalls??[]).filter(c=>c.resolved==='stopOwnedChild'&&c.args[2]==='true').length,0)
base.counts.testDirectGroupStopsWithRawSameFileSpawn=base.files.filter(x=>x.file.startsWith('tests/')).reduce((n,x)=>n+(x.sharedProcessHelperCalls??[]).filter(c=>c.ownership?.startsWith('same-file-raw')).length,0)
base.counts.testDirectGroupStopsWithSharedSpawnOrTrack=base.files.filter(x=>x.file.startsWith('tests/')).reduce((n,x)=>n+(x.sharedProcessHelperCalls??[]).filter(c=>c.ownership==='shared-spawn-or-explicitly-tracked').length,0)
base.counts.testProcessKillLocalStubs=base.files.filter(x=>x.file.startsWith('tests/')&&x.localProcessApiStub).length
base.counts.hashesArePerCurrentFile=true
const injected=[
 {file:'src/user-raycast-build-tools.ts',role:'injected owner',launch:'optional launch callback; default is raw node spawn then explicit trackOwnedChild({detached:true}) before PID writer bookkeeping',stop:'optional stop callback; with custom stop, tracking is delegated to test seam; default group cleanup is shared helper',group:true},
 {file:'src/user-raycast-build-storage-owner.ts',role:'injected owner',launch:'optional launch callback; default worker is root-only',stop:'optional stop callback',group:false},
 {file:'src/user-raycast-build-recovery-owner.ts',role:'injected owner',launch:'optional launch callback; default worker is root-only',stop:'optional stop callback',group:false},
 {file:'src/user-raycast-clipboard-preparer.ts',role:'injected owner',launch:'default detached fixed worker uses spawnOwnedChild',stop:'optional stop callback for controlled fixtures; default uses shared group stop',group:true},
 {file:'tests/user-raycast-build-tool-owner-boundaries.test.ts',role:'injected owner fixture',launch:'fake ChildProcess factory',stop:'fake stop callback; no OS child'},
 {file:'tests/user-raycast-build-tool-process.test.ts',role:'injected owner fixture',launch:'fake/controlled callback; inspect source rows in JSON',stop:'fake or actual worker callback; no assumption without fixture trace'},
 {file:'tests/user-raycast-build-storage-owner.test.ts',role:'injected owner fixture',launch:'fake worker ChildProcess',stop:'fake root-only stop callback'},
 {file:'tests/user-raycast-build-recovery-owner.test.ts',role:'injected owner fixture',launch:'fake worker ChildProcess',stop:'fake root-only stop callback'},
 {file:'tests/user-raycast-clipboard-preparer.test.ts',role:'injected owner fixture',launch:'production wrapper creates fixed worker',stop:'custom callback delegates to stopOwnedChild in selected cases'},
]
base.injectedOwnerReview=injected
const dest='/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-process-cleanup-caller-inventory-v7-final-20261031.json'
fs.writeFileSync(dest,JSON.stringify(base,null,2)+'\n',{flag:'wx',mode:0o600})
console.log(JSON.stringify({dest,files:base.files.length,counts:base.counts},null,2))
