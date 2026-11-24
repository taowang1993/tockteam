import assert from 'node:assert/strict'
import fs from 'node:fs'
import {hash} from 'node:crypto'
import {dirname,join} from 'node:path'
import {pathToFileURL} from 'node:url'
const product='0a3fbf121eb3af7aad7cc82e6cde9d4a11dd7815'
const packagePath="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-packaging-plan/package/runs/run-bK0p90/package-result.json", packageSHA='2c623f3e9929d8cd24e071b5597f1da4a3e5541a0361fcd5356087d184a489a4'
export const extensionId='confirmation-recall-proof'
export const titles={show:'Check Saved Confirmation Choices',peer:'Check Sibling Confirmation Choices'}
const author='TockTeam First-Party Fixture',sha=b=>hash('sha256',b)
export const questions=['First Saved Choice','Second Saved Choice'].map(title=>({title,message:'Choose an answer for this test command.',primaryAction:{title:'Accept Choice',style:'default'},dismissAction:{title:'Dismiss Choice',style:'cancel'},rememberUserChoice:true}))
export function expectedLines(values) {
 return ['Saved answers were '+values.join(', ')+'.','Callbacks were '+values.map((v,i)=>['first','second'][i]+' '+(v?'primary':'dismiss')).join(', ')+'.']
}
const command=`const React = require('react')
const { Detail, confirmAlert } = require('@raycast/api')
const questions = ${JSON.stringify(questions)}
exports.default = function CheckSavedChoices() {
  const [text, setText] = React.useState('Reading saved confirmations.')
  React.useEffect(() => {
    let active = true
    async function read() {
      const answers = [], callbacks = []
      for (const [i, question] of questions.entries()) {
        const scope = ['first', 'second'][i]
        const answer = await confirmAlert({
          ...question,
          primaryAction: { ...question.primaryAction, onAction() { callbacks.push(scope + ' primary') } },
          dismissAction: { ...question.dismissAction, onAction() { callbacks.push(scope + ' dismiss') } },
        })
        if (!active) return
        answers.push(answer)
      }
      if (active) setText('Saved answers were ' + answers.join(', ') + '.\\n\\nCallbacks were ' + callbacks.join(', ') + '.')
    }
    read().catch(error => { if (active) setText('Confirmation failed. ' + String(error.message || error)) })
    return () => { active = false }
  }, [])
  return React.createElement(Detail, { markdown: text })
}
`
const privateDir=p=>{const s=fs.lstatSync(p);assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===process.getuid());assert.equal(s.mode&511,448);assert.equal(fs.realpathSync(p),p)}
export async function prepare(fixture,userData){
 const root=dirname(dirname(fixture));assert.equal(fixture,join(root,'first-party-command',extensionId));assert.equal(userData,join(root,'user-data'))
 for(const folder of [root,dirname(fixture),fixture,userData])privateDir(folder)
 assert.deepEqual(fs.readdirSync(fixture),[])
 const raw=fs.readFileSync(packagePath);assert.equal(sha(raw),packageSHA);const pkg=JSON.parse(raw);assert.equal(pkg.target,product)
 assert.ok(pkg.package.signatureVerified);assert.equal(pkg.package.bundle.sha256,'ba8967d701f716c627b061ec146e73aaec22569ce1565ca3f650c304b2ead063')
 const file=join(pkg.source.root,'src/user-raycast-catalog.ts'),{UserRaycastInstallCatalog}=await import(pathToFileURL(file))
 const manifest={name:extensionId,title:'Saved Confirmation Checks',author,version:'1.0.0',commands:Object.entries(titles).map(([name,title])=>({name,title,mode:'view'}))}
 const members={'package.json':JSON.stringify(manifest,null,2)+'\n','show.js':command,'peer.js':command}
 for(const [name,body] of Object.entries(members))fs.writeFileSync(join(fixture,name),body,{flag:'wx',mode:0o600})
 const launcher=join(userData,'launcher');fs.mkdirSync(launcher,{mode:0o700,recursive:true});privateDir(launcher)
 const options={root:join(launcher,'user-raycast-catalog'),legacyRoot:join(launcher,'user-raycast-install')}
 const catalog=new UserRaycastInstallCatalog(options);assert.deepEqual([...catalog.iterateIdentities()].filter(x=>x.identity),[])
 const candidate=await catalog.prepare(fixture,'show'),approved=await catalog.approve(candidate.digest)
 assert.ok(approved?.install);const id=approved.id,digest=candidate.digest;approved.install.enable()
 assert.equal(approved.install.inventory().enabled,true);assert.deepEqual(approved.install.inventory().commands.map(v=>v.command).sort(),['peer','show'])
 const initial={show:[true,false],peer:[false,true]}
 const freshCatalog=()=>new UserRaycastInstallCatalog(options)
 const bind=(install,name)=>install.confirmationChoices(extensionId,name,digest)
 function inspect(){const fresh=freshCatalog();assert.equal(fresh.entry(id).inventory.candidate.digest,digest);return Object.fromEntries(['show','peer'].map(name=>{const c=bind(fresh.installation(id),name);return [name,questions.map(request=>c.get(request)??null)]}))}
 assert.deepEqual(inspect(),{show:[null,null],peer:[null,null]})
 for(const [name,answers] of Object.entries(initial)){const owner=bind(approved.install,name);questions.forEach((question,i)=>owner.set(question,answers[i]))}
 assert.deepEqual(inspect(),initial)
 const selected=freshCatalog();assert.equal(selected.selected().id,id)
 const identity={extensionId,command:'show',title:titles.show,installationId:id,digest,product,seededVia:'UserRaycastInstall.confirmationChoices',members:Object.fromEntries(Object.entries(members).map(([name,body])=>[name,sha(body)]))}
 return {fixture,userData,identity,inspect,initial,install:selected.installation(id)}
}
