import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party private-runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { createUserRaycastCache } from '../src/user-raycast-cache.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const owner = { webContentsId: 17 }
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
async function fixture(t: TestContext) {
 const root=mkdtempSync(join(tmpdir(),'tockteam-form-store-')),runtime=join(root,'host'),install=new UserRaycastInstall(join(root,'installed'))
 const rootIdentity=lstatSync(root)
 t.diagnostic(`Owned form fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
 const children = observeSpawnedChildren(t), retirements: CapturedChildRetirement[] = []
 const messages: UserRaycastMessage[] = [], errors: string[] = []
 let started = 0
 const manager=new UserRaycastManager({install,runtime,nodePath:process.execPath,artifact,onMessage:(_owner,message)=>messages.push(message),onError:(_owner,error)=>errors.push(error.message)})
 t.after(async()=>{
  await manager.close()
  assert.equal(retirements.length, started, 'Every launched child needs an original retirement receipt')
  for(const receipt of retirements)receipt.assertRetired({group:true})
  t.diagnostic(`Stopped owned process groups: ${retirements.map(receipt=>receipt.pid).join(', ')}`)
  const currentRoot=lstatSync(root)
  assert.ok(currentRoot.isDirectory() && currentRoot.dev === rootIdentity.dev && currentRoot.ino === rootIdentity.ino && currentRoot.uid === rootIdentity.uid,'Only the original form fixture root can be removed')
  rmSync(root,{recursive:true,force:false})
  t.diagnostic(`Removed owned form fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
 })
 await buildUserRaycast(runtime)
 let sourceSequence=0,requestSequence=0
 const select=(name:string,source:string,command='edit')=>{const folder=join(root,`source-${++sourceSequence}`);mkdirSync(folder);writeFileSync(join(folder,'package.json'),JSON.stringify({name,title:'Offline Stored Forms',commands:[{name:'edit',mode:'view'},{name:'other',mode:'view'}]}));for(const file of ['edit','other'])writeFileSync(join(folder,`${file}.js`),source);const selected=install.prepare(folder,command);install.approve(selected.digest);install.enable()}
 const open = async () => {
  await manager.close()
  messages.length = 0; errors.length = 0
  const opening = manager.start(owner)
  if (manager.childPid) {
   started++
   retirements.push(children.capture(manager.childPid))
  }
  await opening
  assert.deepEqual(errors, [])
 }
 const latest=()=>messages.filter(m=>m.root).at(-1)!
 const nodes=(type:string):any[]=>{const found:any[]=[];const walk=(node:any):void=>{if(!node||typeof node==='string')return;if(node.type===type)found.push(node);for(const child of node.children??[])walk(child)};walk(latest().root);return found}
 const field=(id:string,index=0)=>{const node=nodes('raycast-text-field').filter(n=>n.props.id===id)[index];assert.ok(node,`Missing field ${id}`);return node}
 const edit=(id:string,value:unknown,index=0)=>manager.send(owner,{sessionId:latest().sessionId,revision:latest().revision,eventId:field(id,index).props.fieldEventId,requestId:`store-${++requestSequence}`,kind:'fieldChanged',value} as any)
 const act=async(title='Submit Form')=>{const action=nodes('raycast-action').find(n=>n.props.title===title);assert.ok(action);const before=messages.length;manager.send(owner,{sessionId:latest().sessionId,revision:latest().revision,eventId:action.props.actionEventId,kind:'action'});const deadline=Date.now()+3000;while(!messages.slice(before).some(m=>m.type==='outcome')&&!errors.length&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));const outcome=messages.slice(before).find(m=>m.type==='outcome');assert.ok(outcome,JSON.stringify({errors,messages}));return outcome}
 const cache=(name:string,command='edit')=>{const selected=install.status();assert.ok(selected.installed&&selected.enabled);return createUserRaycastCache(install.cacheLocators(name,selected.digest),createUserRaycastStorage(install.statePath(name)).legacyCache)(`form:${command}`)}
 const payloads=(name:string)=>{const directory=cache(name).storageDirectory;return Object.fromEntries(readdirSync(directory).sort().map(file=>[file,readFileSync(join(directory,file))]))}
 return{root,install,manager,messages,errors,select,open,latest,nodes,field,edit,act,cache,payloads}
}
const shell=(fields:string,body='',submit='setAnswer(JSON.stringify(values))',actions='')=>`
 const React=require('react');const {Form,Action,ActionPanel,List,LocalStorage,Cache}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};
 exports.default=function Edit(){const [answer,setAnswer]=React.useState('Ready');${body};return React.createElement(React.Fragment,null,
 React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Submit Form',onSubmit:async values=>{${submit}}}),${actions||'null'})},${fields}),React.createElement(List,null,React.createElement(List.Item,{title:answer})));};`
const choices=`React.createElement(Form.Dropdown,{id:'locale',title:'Language',storeValue:true,defaultValue:'en'},React.createElement(Form.Dropdown.Item,{value:'en',title:'English'}),React.createElement(Form.Dropdown.Item,{value:'fr',title:'French'})),React.createElement(Form.TagPicker,{id:'tags',title:'Colors',storeValue:true,defaultValue:['red']},React.createElement(Form.TagPicker.Item,{value:'red',title:'Red'}),React.createElement(Form.TagPicker.Item,{value:'blue',title:'Blue'})),React.createElement(Form.Dropdown,{id:'temporary',title:'Temporary',defaultValue:'en'},React.createElement(Form.Dropdown.Item,{value:'en',title:'English'}),React.createElement(Form.Dropdown.Item,{value:'fr',title:'French'}))`

test('explicitly stored dropdown and ordered tag choices restore after accepted submission, not edits or cancellation',async t=>{
 const f=await fixture(t);f.select('remember-choices',shell(choices));await f.open()
 assert.equal(f.field('locale').props.value,'en');assert.deepEqual(f.field('tags').props.value,['red'])
 await f.edit('locale','fr');await f.edit('tags',['blue','red']);await f.open()
 assert.equal(f.field('locale').props.value,'en','An unsubmitted edit must not become a default');assert.deepEqual(f.field('tags').props.value,['red'])
 await f.edit('locale','fr');await f.edit('tags',['blue','red']);await f.edit('temporary','fr');assert.equal((await f.act()).succeeded,true)
 await f.open();assert.equal(f.field('locale').props.value,'fr','Accepted stored dropdown selection survives a cold child restart');assert.deepEqual(f.field('tags').props.value,['blue','red']);assert.equal(f.field('temporary').props.value,'en','Persistence is opt-in')
 await f.edit('locale','en');await f.edit('tags',[]);assert.equal((await f.act()).succeeded,true);await f.open();assert.equal(f.field('locale').props.value,'en');assert.deepEqual(f.field('tags').props.value,[])
})

test('field errors block only their own form and keep its last accepted values', async t => {
 const f = await fixture(t)
 const name = 'field-error-store'
 f.select(name, `
  const React = require('react')
  const { Form, Action, ActionPanel, List } = require('@raycast/api')
  const h = React.createElement
  exports.default = function Edit() {
   const [step, setStep] = React.useState(0)
   const [answer, setAnswer] = React.useState('Ready')
   return h(React.Fragment, null,
    h(Form, { actions: h(ActionPanel, null,
     h(Action.SubmitForm, { title: 'Save Choice', onSubmit: values => setAnswer(values.locale) }),
     h(Action, { title: 'Correct Field', onAction: () => setStep(n => n + 1) })) },
     h(Form.Dropdown, { id: 'locale', storeValue: true },
      h(Form.Dropdown.Item, { value: 'en', title: 'English' }),
      h(Form.Dropdown.Item, { value: 'fr', title: 'French' })),
     h(Form.TextField, { id: 'name', error: step === 0 ? 'Enter a name.' : '' }),
     step < 2 && h(Form.Checkbox, { id: 'required', label: 'Required', error: 'Confirm the choice.' })),
    h(Form, { actions: h(ActionPanel, null,
     h(Action.SubmitForm, { title: 'Save Other', onSubmit: values => setAnswer(values.name) })) },
     h(Form.TextField, { id: 'name', defaultValue: 'Other' })),
    h(List, null, h(List.Item, { title: answer })))
  }`)
 await f.open()
 const answer = () => f.nodes('raycast-list-item')[0].props.title
 const formId = f.nodes('raycast-form')[0].props.formId
 const stored = () => f.cache(name).get(formId)
 await f.edit('locale', 'fr')
 assert.equal((await f.act('Save Other')).succeeded, true)
 assert.equal(answer(), 'Other')
 for (const step of [0, 1]) {
  await f.act('Save Choice')
  assert.equal(answer(), 'Other', `An invalid form ran its submit callback at step ${step}`)
  assert.equal(stored(), undefined, 'An invalid submission saved a new default')
  assert.equal((await f.act('Correct Field')).succeeded, true)
 }
 assert.equal((await f.act('Save Choice')).succeeded, true)
 assert.equal(answer(), 'fr')
 await f.open()
 assert.equal(f.field('locale').props.value, 'fr')
 await f.edit('locale', 'en')
 await f.act('Save Choice')
 assert.equal(answer(), 'Ready')
 await f.open()
 assert.equal(f.field('locale').props.value, 'fr', 'The last accepted choice survives an invalid submission')
})

test('false, rejected and cancelled asynchronous submissions preserve the last accepted choices',async t=>{
 const f=await fixture(t);f.select('rejected-store',shell(choices));await f.open();await f.edit('locale','fr');await f.edit('tags',['blue']);assert.equal((await f.act()).succeeded,true)
 for(const submit of ['await new Promise(r=>setTimeout(r,25));return false',"throw Error('Rejected by Fixture')"]){
  f.select('rejected-store',shell(choices,'',submit));await f.open();await f.edit('locale','en');await f.edit('tags',[]);assert.equal((await f.act()).succeeded,false)
  await f.open();assert.equal(f.field('locale').props.value,'fr');assert.deepEqual(f.field('tags').props.value,['blue'])
 }
 f.select('rejected-store',shell(choices,'','await new Promise(()=>{})'));await f.open();await f.edit('locale','en')
 const action=f.nodes('raycast-action')[0];f.manager.send(owner,{sessionId:f.latest().sessionId,revision:f.latest().revision,eventId:action.props.actionEventId,kind:'action'});await f.manager.close()
 f.select('rejected-store',shell(choices));await f.open();assert.equal(f.field('locale').props.value,'fr');assert.deepEqual(f.field('tags').props.value,['blue'])
})

test('controlled values win while reset uses declared defaults and submit mutations cannot change persisted snapshots',async t=>{
 const f=await fixture(t),fields=choices.replace("id:'locale',title:'Language',storeValue:true,defaultValue:'en'","id:'locale',title:'Language',storeValue:true,defaultValue:'en',value:locale,onChange:setLocale").replace("id:'tags',title:'Colors',storeValue:true,defaultValue:['red']","id:'tags',title:'Colors',storeValue:true,defaultValue:['red'],ref:tagsRef")
 f.select('controlled-store',shell(fields,"const [locale,setLocale]=React.useState('en');const tagsRef=React.useRef(null)","setAnswer(JSON.stringify(values));values.tags.push('mutated-by-submit')","React.createElement(Action,{title:'Reset Tags',onAction:()=>tagsRef.current.reset()})"));await f.open();await f.edit('locale','fr');await f.edit('tags',['blue']);assert.equal((await f.act()).succeeded,true)
 await f.open();assert.equal(f.field('locale').props.value,'en','A controlled prop overrides the remembered value');assert.deepEqual(f.field('tags').props.value,['blue'],'Stored arrays do not alias submit callback arguments')
 assert.equal((await f.act('Reset Tags')).succeeded,true);assert.deepEqual(f.field('tags').props.value,['red'],'Reset restores the declared default, not the remembered value')
 assert.equal((await f.act()).succeeded,true)
 f.select('controlled-store',shell(choices.replaceAll('storeValue:true','storeValue:false')));await f.open();assert.equal(f.field('locale').props.value,'en');assert.deepEqual(f.field('tags').props.value,['red'])
})

test('stored choices survive submit-triggered unmount and remain separate between extensions and commands',async t=>{
 const f=await fixture(t),code=`const React=require('react');const {Form,Action,ActionPanel,List}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=function Edit(){const [saved,setSaved]=React.useState(null);if(saved)return React.createElement(List,null,React.createElement(List.Item,{title:JSON.stringify(saved)}));return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Submit Form',onSubmit:values=>setSaved(values)}))},${choices});}`
 f.select('scope-first',code);await f.open();await f.edit('locale','fr');await f.edit('tags',['blue']);assert.equal((await f.act()).succeeded,true)
 // The callback outcome does not promise that React has committed its visible unmount yet.
 const deadline=Date.now()+2500;while(f.nodes('raycast-form').length&&!f.errors.length&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10))
 assert.equal(f.nodes('raycast-form').length,0)
 await f.open();assert.equal(f.field('locale').props.value,'fr');assert.deepEqual(f.field('tags').props.value,['blue'])
 f.select('scope-first',code,'other');await f.open();assert.equal(f.field('locale').props.value,'en');assert.deepEqual(f.field('tags').props.value,['red']);await f.edit('tags',[]);assert.equal((await f.act()).succeeded,true)
 f.select('scope-second',code);await f.open();assert.equal(f.field('locale').props.value,'en');assert.deepEqual(f.field('tags').props.value,['red']);await f.edit('locale','en');assert.equal((await f.act()).succeeded,true)
 f.select('scope-first',code);await f.open();assert.equal(f.field('locale').props.value,'fr');assert.deepEqual(f.field('tags').props.value,['blue'])
 f.select('scope-first',code,'other');await f.open();assert.deepEqual(f.field('tags').props.value,[])
})

test('mounted forms with the same field ID keep separate remembered values and local storage clearing cannot erase them',async t=>{
 const f=await fixture(t),code=`const React=require('react');const {Form,Action,ActionPanel,List,LocalStorage,Cache}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=function Edit(){const [answer,setAnswer]=React.useState('Ready');const form=(title,value)=>React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title,onSubmit:values=>setAnswer(JSON.stringify(values))}),React.createElement(Action,{title:'Clear Extension Cache',onAction:async()=>{await LocalStorage.setItem('saved','local');new Cache({namespace:'personal'}).set('saved','named');await LocalStorage.clear();new Cache().clear();if(new Cache({namespace:'personal'}).get('saved')!=='named')throw Error('Named cache lost')}}))},React.createElement(Form.Dropdown,{id:'choice',defaultValue:value,storeValue:true},React.createElement(Form.Dropdown.Item,{value:'en',title:'English'}),React.createElement(Form.Dropdown.Item,{value:'fr',title:'French'})));return React.createElement(React.Fragment,null,form('Save First Form','en'),form('Save Second Form','fr'),React.createElement(List,null,React.createElement(List.Item,{title:answer})));}`
 const visibleChoice=async(value:string)=>{const expected=JSON.stringify({choice:value}),deadline=Date.now()+2500;while(f.nodes('raycast-list-item')[0]?.props.title!==expected&&!f.errors.length&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));assert.equal(f.nodes('raycast-list-item')[0]?.props.title,expected)}
 f.select('separate-forms',code);await f.open();await f.edit('choice','fr',0);assert.equal((await f.act('Save First Form')).succeeded,true);await visibleChoice('fr')
 await f.edit('choice','en',1);assert.equal((await f.act('Save Second Form')).succeeded,true);await visibleChoice('en');assert.equal((await f.act('Clear Extension Cache')).succeeded,true)
 await f.open();assert.equal(f.field('choice',0).props.value,'fr');assert.equal(f.field('choice',1).props.value,'en')
})

test('common explicitly stored fields retain empty strings, false values and prototype-named IDs',async t=>{
 const f=await fixture(t),fields=`React.createElement(Form.TextField,{id:'__proto__',defaultValue:'text',storeValue:true}),React.createElement(Form.PasswordField,{id:'constructor',defaultValue:'fake-only',storeValue:true}),React.createElement(Form.TextArea,{id:'area',defaultValue:'area',storeValue:true}),React.createElement(Form.Checkbox,{id:'flag',defaultValue:true,storeValue:true,label:'Fake Flag'})`
 f.select('typed-store',shell(fields));await f.open();for(const [id,value]of [['__proto__',''],['constructor','fake-changed'],['area','line\nline'],['flag',false]]as const)await f.edit(id,value);assert.equal((await f.act()).succeeded,true);await f.open()
 assert.equal(f.field('__proto__').props.value,'');assert.equal(f.field('constructor').props.value,'fake-changed');assert.equal(f.field('area').props.value,'line\nline');assert.equal(f.field('flag').props.value,false)
 const store=f.cache('typed-store'),formId=f.nodes('raycast-form')[0].props.formId
 assert.equal(store.get(formId),JSON.stringify([['__proto__','text',''],['constructor','password','fake-changed'],['area','textarea','line\nline'],['flag','checkbox',false]]))
 assert.equal(lstatSync(store.storageDirectory).mode&0o777,0o700)
 for(const file of readdirSync(store.storageDirectory))assert.equal(lstatSync(join(store.storageDirectory,file)).mode&0o777,0o600)
})

test('oversized stored snapshots reject before submitting and preserve prior exact bytes and choices',async t=>{
 const f=await fixture(t);f.select('bounded-store',shell(choices));await f.open();await f.edit('locale','fr');await f.edit('tags',['blue']);assert.equal((await f.act()).succeeded,true)
 const formId=f.nodes('raycast-form')[0].props.formId,before=f.payloads('bounded-store'),value=f.cache('bounded-store').get(formId)
 await f.open();await f.edit('tags',Array.from({length:64},(_,i)=>String(i)+':'+ 'x'.repeat(80)))
 const outcome=await f.act();assert.equal(outcome.succeeded,false);assert.match(outcome.message??'',/4 KiB/);assert.equal(f.nodes('raycast-list-item')[0].props.title,'Ready','Known overflow must not run the submit callback');assert.deepEqual(f.payloads('bounded-store'),before);assert.equal(f.cache('bounded-store').get(formId),value)
 await f.open();assert.equal(f.field('locale').props.value,'fr');assert.deepEqual(f.field('tags').props.value,['blue'])
})

test('replaced native and legacy Cache files fail visibly without overwriting their targets or claiming persistence success',async t=>{
 for(const native of [true,false]){
  const f=await fixture(t);f.select('write-error-store',shell(choices));await f.open()
  if(native){await f.edit('locale','fr');assert.equal((await f.act()).succeeded,true)}
  else createUserRaycastStorage(f.install.statePath('write-error-store')).cache('form:edit').set(f.nodes('raycast-form')[0].props.formId,JSON.stringify([['locale','dropdown','fr']]))
  await f.open();assert.equal(f.field('locale').props.value,'fr');await f.edit('locale','en')
  const path=native?join(f.install.cacheLocators('write-error-store',f.install.status().digest).root,'index.v1.sqlite'):f.install.statePath('write-error-store'),target=join(f.root,'replacement'),payloads=native?f.payloads('write-error-store'):undefined,before=readFileSync(path)
  writeFileSync(target,before);rmSync(path);symlinkSync(target,path)
  const outcome=await f.act();assert.equal(outcome.succeeded,false);assert.match(outcome.message??'',native?/Cache Needs Owner/:/storage.*invalid/i);assert.deepEqual(readFileSync(target),before)
  if(native)assert.deepEqual(f.payloads('write-error-store'),payloads)
 }
})

test('retired fields cannot overflow the remembered-field bound or write an unreadable replacement',async t=>{
 const f=await fixture(t),fields=Array.from({length:64},(_,i)=>`React.createElement(Form.TextField,{id:'field-${i}',storeValue:true,defaultValue:'v'})`).join(',')
 f.select('retired-store',shell(fields));await f.open();assert.equal((await f.act()).succeeded,true)
 const formId=f.nodes('raycast-form')[0].props.formId,before=f.payloads('retired-store'),value=f.cache('retired-store').get(formId)
 f.select('retired-store',shell("React.createElement(Form.TextField,{id:'new-field',storeValue:true,defaultValue:'new'})"));await f.open()
 assert.equal((await f.act()).succeeded,false);assert.equal(f.nodes('raycast-list-item')[0].props.title,'Ready','An unrepresentable saved snapshot must reject before the submit callback');assert.deepEqual(f.payloads('retired-store'),before);assert.equal(f.cache('retired-store').get(formId),value)
})

test('invalid stored records reject without rewriting while opted-out fields ignore them',async t=>{
 const f=await fixture(t);f.select('invalid-store',shell(choices));await f.open();await f.edit('locale','fr');assert.equal((await f.act()).succeeded,true)
 const formId=f.nodes('raycast-form')[0].props.formId,record=JSON.parse(f.cache('invalid-store').get(formId)!)as any[]
 await f.manager.close()
 for(const raw of ['not-json',JSON.stringify(record.concat([record[0]])),JSON.stringify(record.map(entry=>entry[0]==='locale'?[entry[0],'checkbox','invalid']:entry)),JSON.stringify(record.map(entry=>entry[0]==='tags'?[entry[0],entry[1],['red','red']]:entry)),'x'.repeat(4097)]){
  f.cache('invalid-store').set(formId,raw);const before=f.payloads('invalid-store')
  await f.open().catch(()=>{});const deadline=Date.now()+2500;while(!f.errors.length&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10))
  // React may wrap render errors; the public failure and unchanged payload bytes are the contract.
  assert.ok(f.errors.length,'Corrupt stored data must fail visibly');assert.equal(f.messages.some(m=>m.type==='outcome'&&m.succeeded),false);await f.manager.close();assert.deepEqual(f.payloads('invalid-store'),before);assert.equal(f.cache('invalid-store').get(formId),raw)
 }
 f.select('invalid-store',shell(choices.replaceAll('storeValue:true','storeValue:false')));await f.open();assert.equal(f.field('locale').props.value,'en');assert.deepEqual(f.field('tags').props.value,['red']);assert.equal((await f.act()).succeeded,true)
})

test('old Form tuples restore without migration and accepted saves preserve exact legacy and typed LocalStorage bytes',async t=>{
 const f=await fixture(t);f.select('legacy-form-store',shell(choices));await f.open()
 const formId=f.nodes('raycast-form')[0].props.formId,path=f.install.statePath('legacy-form-store'),locators=f.install.cacheLocators('legacy-form-store',f.install.status().digest),old=createUserRaycastStorage(path)
 old.cache('form:edit').set(formId,JSON.stringify([['locale','dropdown','fr'],['tags','tagpicker',['blue','red']]]));await old.setItem('fake-flag',false)
 const before=readFileSync(path),typed=readFileSync(`${path}.local-storage.v1.json`)
 assert.equal(existsSync(locators.root),false)
 await f.open();assert.equal(f.field('locale').props.value,'fr');assert.deepEqual(f.field('tags').props.value,['blue','red']);assert.equal(existsSync(locators.root),false,'Cold legacy reads do not initialize or migrate Cache')
 assert.deepEqual(readFileSync(path),before);assert.deepEqual(readFileSync(`${path}.local-storage.v1.json`),typed)
 await f.edit('locale','en');assert.equal((await f.act()).succeeded,true);await f.open();assert.equal(f.field('locale').props.value,'en');assert.deepEqual(f.field('tags').props.value,['blue','red'])
 assert.deepEqual(readFileSync(path),before);assert.deepEqual(readFileSync(`${path}.local-storage.v1.json`),typed);assert.equal(await createUserRaycastStorage(path).getItem('fake-flag'),false)
})

test('field-kind changes use their own defaults without discarding unrelated remembered values',async t=>{
 const f=await fixture(t);f.select('kind-store',shell(choices));await f.open();await f.edit('locale','fr');await f.edit('tags',['blue']);assert.equal((await f.act()).succeeded,true)
 f.select('kind-store',shell("React.createElement(Form.Checkbox,{id:'locale',defaultValue:false,storeValue:true,label:'New Kind'})"));await f.open();assert.equal(f.field('locale').props.value,false);await f.edit('locale',true);assert.equal((await f.act()).succeeded,true)
 f.select('kind-store',shell(choices));await f.open();assert.equal(f.field('locale').props.value,'en','A different typed field cannot inherit the old choice');assert.deepEqual(f.field('tags').props.value,['blue'],'Submitting a partial form preserves absent remembered fields')
})

const pushedFormSource=`const React=require('react');const{Form,Action,ActionPanel,List,useNavigation}=require('@raycast/api');
 function Editor({label}){const{pop}=useNavigation();return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Save Editor',onSubmit:()=>pop()}))},React.createElement(Form.Dropdown,{id:'locale',title:label,defaultValue:'en',storeValue:true},React.createElement(Form.Dropdown.Item,{value:'en',title:'English'}),React.createElement(Form.Dropdown.Item,{value:'fr',title:'French'})))}
 exports.default=function Root(){const{push}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Settings',actions:React.createElement(ActionPanel,null,...['First','Second'].map(label=>React.createElement(Action,{key:label,title:'Open '+label+' Editor',onAction:()=>push(React.createElement(Editor,{key:label,label}))})))}))};`

test('an explicitly keyed pushed Form restores accepted choices when the same editor is reopened', { timeout: 20000 }, async t => {
 const f=await fixture(t)
 const until=async(predicate:()=>boolean,label:string)=>{const deadline=Date.now()+3000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),label);assert.deepEqual(f.errors,[])}
 f.select('remember-pushed-form',pushedFormSource);await f.open()
 assert.equal((await f.act('Open First Editor')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===1,'the pushed editor is rendered')
 const firstId=f.nodes('raycast-form')[0].props.formId
 assert.equal(f.field('locale').props.value,'en')
 await f.edit('locale','fr');assert.equal((await f.act('Save Editor')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===0,'accepted submission returns to the root')
 assert.equal(f.cache('remember-pushed-form').get(firstId),JSON.stringify([['locale','dropdown','fr']]),'accepted values were actually saved before testing restoration')
 assert.equal((await f.act('Open First Editor')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===1,'the same explicitly keyed editor is rendered again')
 t.diagnostic(`Pushed Form identities: ${JSON.stringify({first:firstId,reopened:f.nodes('raycast-form')[0].props.formId})}`)
 assert.equal(f.field('locale').props.value,'fr','reopening the same keyed editor retains its accepted stored choice')
})

test('distinct keyed pushed Forms do not inherit another editor’s choice after a cold restart', { timeout: 20000 }, async t => {
 const f=await fixture(t)
 const until=async(predicate:()=>boolean,label:string)=>{const deadline=Date.now()+3000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),label);assert.deepEqual(f.errors,[])}
 f.select('remember-distinct-pushed-forms',pushedFormSource);await f.open()
 assert.equal((await f.act('Open First Editor')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===1,'the first editor is rendered')
 const firstId=f.nodes('raycast-form')[0].props.formId
 await f.edit('locale','fr');assert.equal((await f.act('Save Editor')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===0,'accepted submission returns to the root')
 assert.equal(f.cache('remember-distinct-pushed-forms').get(firstId),JSON.stringify([['locale','dropdown','fr']]))
 await f.open()
 assert.equal((await f.act('Open Second Editor')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===1,'the different keyed editor is rendered')
 t.diagnostic(`Distinct Form identities across restart: ${JSON.stringify({first:firstId,other:f.nodes('raycast-form')[0].props.formId})}`)
 assert.equal(f.field('locale').props.value,'en','a different keyed editor retains its own default without borrowing another screen’s saved value')
})

test('the same keyed child Form stays isolated under different keyed ancestors after a cold restart', { timeout: 20000 }, async t => {
 const f=await fixture(t)
 const source=`const React=require('react');const{Form,Action,ActionPanel,List,useNavigation}=require('@raycast/api');
 function Editor({title}){const{pop}=useNavigation();return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Save Child',onSubmit:()=>pop()}))},React.createElement(Form.Dropdown,{id:'locale',title,defaultValue:'en',storeValue:true},...['en','fr','de'].map(value=>React.createElement(Form.Dropdown.Item,{key:value,value,title:value}))));}
 function Parent({name}){const{push,pop}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:name,actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Shared Child',onAction:()=>push(React.createElement(Editor,{key:'shared-child',title:name}))}),React.createElement(Action,{title:'Back',onAction:pop}))}));}
 exports.default=function Root(){const{push}=useNavigation();return React.createElement(List,null,...['Alpha','Beta'].map(name=>React.createElement(List.Item,{key:name,title:name,actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open '+name,onAction:()=>push(React.createElement(Parent,{key:name,name}))}))})));};`
 const until=async(predicate:()=>boolean,label:string)=>{const deadline=Date.now()+3000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),label);assert.deepEqual(f.errors,[])}
 f.select('keyed-ancestor-forms',source);await f.open()
 const openChild=async(parent:string)=>{assert.equal((await f.act('Open '+parent)).succeeded,true);await until(()=>f.nodes('raycast-action').some(node=>node.props.title==='Open Shared Child'),`${parent} parent is rendered`);assert.equal((await f.act('Open Shared Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1,`${parent} child is rendered`)}
 await openChild('Alpha');const alphaId=f.nodes('raycast-form')[0].props.formId
 await f.edit('locale','fr');assert.equal((await f.act('Save Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===0,'Alpha child returns to its parent')
 assert.equal(f.cache('keyed-ancestor-forms').get(alphaId),JSON.stringify([['locale','dropdown','fr']]))
 assert.equal((await f.act('Back')).succeeded,true);await openChild('Beta')
 const betaId=f.nodes('raycast-form')[0].props.formId
 assert.notEqual(betaId,alphaId,'the shared child key is scoped by its explicitly keyed parent')
 assert.equal(f.field('locale').props.value,'en','Beta must not inherit Alpha’s saved value')
 await f.edit('locale','de');assert.equal((await f.act('Save Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===0,'Beta child returns to its parent')
 assert.equal(f.cache('keyed-ancestor-forms').get(betaId),JSON.stringify([['locale','dropdown','de']]))
 assert.equal((await f.act('Back')).succeeded,true);await f.open()
 await openChild('Alpha');assert.equal(f.field('locale').props.value,'fr','Alpha restores after a cold child restart');assert.equal((await f.act('Save Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===0,'restored Alpha child returns')
 assert.equal((await f.act('Back')).succeeded,true);await openChild('Beta');assert.equal(f.field('locale').props.value,'de','Beta restores its distinct value after a cold child restart')
})

test('keyed sibling Forms retain stored choices through reorder, pop and cold restart', { timeout: 20000 }, async t => {
  const f = await fixture(t)
  const source = `
    const { createElement, Fragment, useState } = require('react')
    const { Form, Action, ActionPanel, List, useNavigation } = require('@raycast/api')
    function Screen() {
      const { pop } = useNavigation()
      const [count, setCount] = useState(0)
      const [reversed, setReversed] = useState(false)
      function form(key, title, initial) {
        const submit = createElement(Action.SubmitForm, { title: 'Save ' + title, onSubmit: () => setCount(value => value + 1) })
        const options = ['en', 'fr', 'de'].map(value => createElement(Form.Dropdown.Item, { key: value, value, title: value }))
        return createElement(Form, { key, actions: createElement(ActionPanel, null, submit) },
          createElement(Form.Dropdown, { id: 'locale', title, defaultValue: initial, storeValue: true }, ...options))
      }
      const forms = [form('first', 'First', 'en'), form('second', 'Second', 'fr')]
      const actions = createElement(ActionPanel, null,
        createElement(Action, { title: 'Reverse Forms', onAction: () => setReversed(value => !value) }),
        createElement(Action, { title: 'Back From Forms', onAction: pop }))
      return createElement(Fragment, null, ...(reversed ? forms.reverse() : forms),
        createElement(List, null, createElement(List.Item, { title: 'Saved ' + count, actions })))
    }
    exports.default = function Root() {
      const { push } = useNavigation()
      const open = createElement(Action, { title: 'Open Forms', onAction: () => push(createElement(Screen, { key: 'settings' })) })
      return createElement(List, null, createElement(List.Item, { title: 'Open Forms', actions: createElement(ActionPanel, null, open) }))
    }`
  const waitFor = async (check: () => boolean, label: string) => {
    const deadline = Date.now() + 3000
    while (!check() && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.deepEqual(f.errors, [])
    assert.ok(check(), label)
  }
  const enter = async () => {
    assert.equal((await f.act('Open Forms')).succeeded, true)
    await waitFor(() => f.nodes('raycast-form').length === 2, 'both Forms appear')
  }
  const rows = () => f.nodes('raycast-form').map((form, index) => {
    const field = f.field('locale', index)
    return { formId: form.props.formId, title: field.props.title, value: field.props.value }
  })
  const save = async (title: string, count: number) => {
    assert.equal((await f.act('Save ' + title)).succeeded, true)
    await waitFor(() => f.nodes('raycast-list-item').some(node => node.props.title === 'Saved ' + count), 'the submitted Form rerenders')
  }

  f.select('stable-keyed-forms', source)
  await f.open()
  await enter()
  const [firstId, secondId] = rows().map(row => row.formId)
  assert.notEqual(firstId, secondId)
  const first = { formId: firstId, title: 'First', value: 'fr' }
  const second = { formId: secondId, title: 'Second', value: 'de' }
  await f.edit('locale', first.value, 0)
  await save(first.title, 1)
  assert.deepEqual(rows(), [first, { ...second, value: 'fr' }])
  await f.edit('locale', second.value, 1)
  await save(second.title, 2)
  assert.deepEqual(rows(), [first, second])

  assert.equal((await f.act('Reverse Forms')).succeeded, true)
  await waitFor(() => rows()[0]?.title === 'Second', 'the mounted Forms have swapped positions')
  assert.deepEqual(rows(), [second, first])
  const editedSecond = { ...second, value: 'en' }
  await f.edit('locale', editedSecond.value, 0)
  await save(editedSecond.title, 3)
  assert.deepEqual(rows(), [editedSecond, first])
  const cache = f.cache('stable-keyed-forms')
  assert.equal(cache.get(firstId), JSON.stringify([['locale', 'dropdown', first.value]]))
  assert.equal(cache.get(secondId), JSON.stringify([['locale', 'dropdown', editedSecond.value]]))

  assert.equal((await f.act('Back From Forms')).succeeded, true)
  await waitFor(() => f.nodes('raycast-form').length === 0, 'the keyed screen is popped')
  await enter()
  assert.deepEqual(rows(), [first, editedSecond])
  await f.open()
  await enter()
  assert.deepEqual(rows(), [first, editedSecond])

  // Simulate a later extension revision: keep extension ID, command, outer route key,
  // and support cache, but reverse the authored keyed sibling order before cold launch.
  const reversedSource = source.replace(
    "const forms = [form('first', 'First', 'en'), form('second', 'Second', 'fr')]",
    "const forms = [form('second', 'Second', 'fr'), form('first', 'First', 'en')]",
  )
  assert.notEqual(reversedSource, source, 'the candidate revision reverses only the two sibling Forms')
  f.select('stable-keyed-forms', reversedSource)
  await f.open()
  await enter()
  const actual = rows().map(({ title, value }) => ({ title, value }))
  const expectedByAuthoredKey = [{ title: 'Second', value: 'en' }, { title: 'First', value: 'fr' }]
  t.diagnostic(`Cross-launch keyed sibling result: ${JSON.stringify({ expectedByAuthoredKey, actual })}`)
  assert.deepEqual(actual, expectedByAuthoredKey, 'each keyed Form should recover its own stored value after a cold-start order change')
})

test('conditionally remounted keyed Forms restore only their own accepted picker choices in the same screen', { timeout: 20000 }, async t => {
  const f = await fixture(t)
  const name = 'conditionally-remounted-forms'
  const source = `
    const { createElement, Fragment, useState } = require('react')
    const { Form, Action, ActionPanel, List, useNavigation } = require('@raycast/api')
    function Screen() {
      const [editor, setEditor] = useState(null)
      const [status, setStatus] = useState('Ready')
      const controls = createElement(ActionPanel, null,
        createElement(Action, { title: 'Show First Form', onAction: () => setEditor('First') }),
        createElement(Action, { title: 'Show Second Form', onAction: () => setEditor('Second') }),
        createElement(Action, { title: 'Hide Form', onAction: () => setEditor(null) }))
      const save = createElement(Action.SubmitForm, {
        title: 'Save Choices',
        onSubmit: values => setStatus(JSON.stringify({ editor, values })),
      })
      return createElement(Fragment, null,
        createElement(List, null, createElement(List.Item, { title: status, actions: controls })),
        editor && createElement(Form, { key: editor, actions: createElement(ActionPanel, null, save) },
          createElement(Form.Dropdown, { id: 'locale', title: editor + ' Language', defaultValue: 'en', storeValue: true },
            createElement(Form.Dropdown.Item, { value: 'en', title: 'English' }),
            createElement(Form.Dropdown.Item, { value: 'fr', title: 'French' })),
          createElement(Form.TagPicker, { id: 'tags', title: 'Colors', defaultValue: ['red'], storeValue: true },
            createElement(Form.TagPicker.Item, { value: 'red', title: 'Red' }),
            createElement(Form.TagPicker.Item, { value: 'blue', title: 'Blue' }))))
    }
    exports.default = function Root() {
      const { push } = useNavigation()
      const open = createElement(Action, {
        title: 'Open Editor Screen', onAction: () => push(createElement(Screen, { key: 'editors' })),
      })
      return createElement(List, null, createElement(List.Item, {
        title: 'Open Editor Screen', actions: createElement(ActionPanel, null, open),
      }))
    }
  `
  f.select(name, source)
  await f.open()
  const { sessionId } = f.latest()
  const childPid = f.manager.childPid
  assert.ok(childPid)
  const until = async (check: () => boolean, label: string) => {
    const deadline = Date.now() + 3000
    while (!check() && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.deepEqual(f.errors, [])
    assert.ok(check(), label)
    assert.equal(f.latest().sessionId, sessionId)
    assert.equal(f.manager.childPid, childPid)
  }
  const show = async (editor: string) => {
    assert.equal((await f.act(`Show ${editor} Form`)).succeeded, true)
    await until(() => f.nodes('raycast-form').length === 1 &&
      f.nodes('raycast-text-field').some(field => field.props.id === 'locale' && field.props.title === `${editor} Language`),
    `${editor} Form is present`)
    const id = f.nodes('raycast-form')[0].props.formId
    assert.equal(typeof id, 'string')
    assert.ok(id)
    return id
  }
  const hide = async () => {
    assert.equal((await f.act('Hide Form')).succeeded, true)
    await until(() => f.nodes('raycast-form').length === 0, 'the Form disappears while the screen stays mounted')
  }
  const values = () => ({ locale: f.field('locale').props.value, tags: f.field('tags').props.value })
  const acceptedValues = (form: string) => {
    const stored = f.cache(name).get(form)
    assert.ok(stored, 'the accepted values have a cache record for this Form')
    const fields = JSON.parse(stored) as [string, string, unknown][]
    return Object.fromEntries(fields.map(([id, , value]) => [id, value]))
  }
  const save = async (editor: string, expected: { locale: string; tags: string[] }) => {
    assert.equal((await f.act('Save Choices')).succeeded, true)
    const title = JSON.stringify({ editor, values: expected })
    await until(() => f.nodes('raycast-list-item').some(item => item.props.title === title), 'the submit callback receives the exact picker values')
  }

  assert.equal((await f.act('Open Editor Screen')).succeeded, true)
  await until(() => f.nodes('raycast-action').some(action => action.props.title === 'Show First Form'), 'the keyed editor screen opens')
  const first = await show('First')
  const defaults = { locale: 'en', tags: ['red'] }
  const acceptedFirst = { locale: 'fr', tags: ['blue', 'red'] }
  const acceptedSecond = { locale: 'en', tags: ['blue'] }
  assert.deepEqual(values(), defaults)
  await f.edit('locale', acceptedFirst.locale)
  await f.edit('tags', acceptedFirst.tags)
  await save('First', acceptedFirst)
  assert.deepEqual(acceptedValues(first), acceptedFirst)
  const stored = f.payloads(name)

  await f.edit('locale', defaults.locale)
  await f.edit('tags', defaults.tags)
  assert.deepEqual(values(), defaults)
  await hide()
  assert.deepEqual(f.payloads(name), stored, 'hiding a draft leaves accepted cache bytes intact')
  const second = await show('Second')
  assert.notEqual(second, first)
  assert.deepEqual(values(), defaults, 'a sibling key with the same field IDs starts with its own defaults')
  await f.edit('tags', acceptedSecond.tags)
  await save('Second', acceptedSecond)
  assert.deepEqual(acceptedValues(first), acceptedFirst)
  assert.deepEqual(acceptedValues(second), acceptedSecond)
  await hide()

  assert.equal(await show('First'), first)
  assert.deepEqual(values(), acceptedFirst)
  await hide()
  assert.equal(await show('Second'), second)
  assert.deepEqual(values(), acceptedSecond)
  t.diagnostic(`Keyed Form remount retained two independent accepted values in one worker session: ${JSON.stringify({ first, second, acceptedFirst, acceptedSecond })}`)
})

test('distinct React keys with lone surrogates and replacement characters keep separate Form identities', { timeout: 20000 }, async t => {
  const f = await fixture(t)
  const unpairedSurrogate = String.fromCharCode(0xd800)
  const replacementCharacter = '\uFFFD'
  assert.notEqual(unpairedSurrogate, replacementCharacter)
  const source = `
    const React = require('react')
    const { Form, Action, ActionPanel, List, useNavigation } = require('@raycast/api')
    const keys = ${JSON.stringify([unpairedSurrogate, replacementCharacter])}
    function Screen() {
      const { pop } = useNavigation()
      const makeForm = (key, title, initial) => React.createElement(Form, {
        key,
        actions: React.createElement(ActionPanel, null,
          React.createElement(Action.SubmitForm, { title: 'Save ' + title, onSubmit: () => {} }))
      }, React.createElement(Form.Dropdown, { id: 'locale', title, defaultValue: initial, storeValue: true },
        ...['en', 'fr', 'de'].map(value => React.createElement(Form.Dropdown.Item, { key: value, value, title: value }))))
      const actions = React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Back From Unicode Forms', onAction: pop }))
      return React.createElement(React.Fragment, null,
        makeForm(keys[0], 'Unpaired Surrogate', 'en'),
        makeForm(keys[1], 'Replacement Character', 'en'),
        React.createElement(List, null, React.createElement(List.Item, { title: 'Unicode Forms', actions })))
    }
    exports.default = function Root() {
      const { push } = useNavigation()
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Open Unicode Forms',
        actions: React.createElement(ActionPanel, null, React.createElement(Action, {
          title: 'Open Unicode Forms', onAction: () => push(React.createElement(Screen, { key: 'settings' }))
        })) }))
    }`
  const enter = async () => {
    assert.equal((await f.act('Open Unicode Forms')).succeeded, true)
    const deadline = Date.now() + 3000
    while (f.nodes('raycast-form').length !== 2 && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.deepEqual(f.errors, [])
    assert.equal(f.nodes('raycast-form').length, 2)
  }
  const rows = () => f.nodes('raycast-form').map((form, index) => ({
    formId: form.props.formId,
    title: f.field('locale', index).props.title,
    value: f.field('locale', index).props.value,
  }))

  f.select('unicode-keyed-forms', source)
  await f.open()
  await enter()
  const initialRows = rows()
  assert.notEqual(initialRows[0]?.formId, initialRows[1]?.formId,
    'different valid React string keys must not collapse to the same stored Form ID')

  await f.edit('locale', 'fr', 0)
  assert.equal((await f.act('Save Unpaired Surrogate')).succeeded, true)
  await f.edit('locale', 'de', 1)
  assert.equal((await f.act('Save Replacement Character')).succeeded, true)
  await f.open()
  await enter()
  assert.deepEqual(rows().map(({ title, value }) => ({ title, value })), [
    { title: 'Unpaired Surrogate', value: 'fr' },
    { title: 'Replacement Character', value: 'de' },
  ], 'each distinct key restores only its own accepted stored choice after a cold child restart')
})

test('keyed Forms keep positional slots allocated so mixed unkeyed data and old bytes do not shift', { timeout: 20000 }, async t => {
  const f = await fixture(t)
  const name = 'mixed-keyed-positional'
  const source = `
    const React = require('react')
    const { Form, Action, ActionPanel, List, useNavigation } = require('@raycast/api')
    function Editor() {
      const { pop } = useNavigation()
      const [reversed, setReversed] = React.useState(false)
      const make = (key, title, initial) => React.createElement(Form, {
        ...(key === null ? {} : { key }),
        actions: React.createElement(ActionPanel, null,
          React.createElement(Action.SubmitForm, { title: 'Save ' + title, onSubmit: () => {} }))
      }, React.createElement(Form.Dropdown, { id: 'locale', title, defaultValue: initial, storeValue: true },
        ...['en', 'fr', 'de'].map(value => React.createElement(Form.Dropdown.Item, { key: value, value, title: value }))))
      const forms = [make('first', 'First', 'en'), make(null, 'Middle', 'en'), make('second', 'Second', 'fr')]
      const actions = React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Reverse Forms', onAction: () => setReversed(value => !value) }),
        React.createElement(Action, { title: 'Back From Forms', onAction: pop }))
      return React.createElement(React.Fragment, null, ...(reversed ? [forms[2], forms[1], forms[0]] : forms),
        React.createElement(List, null, React.createElement(List.Item, { title: 'Mixed Forms', actions })))
    }
    exports.default = function Root() {
      const { push } = useNavigation()
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Open Mixed Forms',
        actions: React.createElement(ActionPanel, null, React.createElement(Action, {
          title: 'Open Mixed Forms', onAction: () => push(React.createElement(Editor, { key: 'settings' }))
        })) }))
    }`
  f.select(name, source)
  await f.open()
  assert.equal((await f.act('Open Mixed Forms')).succeeded, true)
  const route = createHash('sha256').update(JSON.stringify(['tockteam.form-route.v1', 'root', 'settings'])).digest('hex')
  const cache = f.cache(name)
  const legacyIds = [0, 1, 2].map(slot => `route:${route}:form:${slot}`)
  const original = [
    '[ ["locale","dropdown","fr"] ]',
    '[ ["locale","dropdown","de"] ]',
    '[ ["locale","dropdown","en"] ]',
  ].map(value => JSON.stringify(JSON.parse(value)))
  legacyIds.forEach((id, index) => cache.set(id, original[index]!))

  await f.open()
  assert.equal((await f.act('Open Mixed Forms')).succeeded, true)
  const waitForForms = async (titles: string[]) => {
    const deadline = Date.now() + 3000
    while (f.nodes('raycast-form').length !== 3 && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.deepEqual(f.errors, [])
    const fields = f.nodes('raycast-text-field')
    assert.deepEqual(fields.map(field => field.props.title), titles)
  }
  const values = () => f.nodes('raycast-text-field').map(field => field.props.value)
  await waitForForms(['First', 'Middle', 'Second'])
  assert.deepEqual(values(), ['en', 'de', 'fr'], 'keyed Forms ignore old positional payloads while the unkeyed Form reads its original slot 1')
  assert.equal(f.nodes('raycast-form')[1]?.props.formId, legacyIds[1], 'the unkeyed Form keeps its original allocated slot')
  assert.equal(cache.get(legacyIds[1]!), original[1]!, 'the unread unkeyed positional payload remains byte-for-byte unchanged')

  assert.equal((await f.act('Save First')).succeeded, true)
  assert.equal((await f.act('Save Second')).succeeded, true)
  assert.equal(cache.get(legacyIds[0]!), original[0]!, 'the first old positional payload remains byte-for-byte unchanged')
  assert.equal(cache.get(legacyIds[1]!), original[1]!, 'the unkeyed positional payload remains byte-for-byte unchanged')
  assert.equal(cache.get(legacyIds[2]!), original[2]!, 'the third old positional payload remains byte-for-byte unchanged')
  assert.notEqual(cache.get(f.nodes('raycast-form')[0]!.props.formId), original[0], 'the keyed Form stores under its stable identity')

  assert.equal((await f.act('Reverse Forms')).succeeded, true)
  const deadline = Date.now() + 3000
  while (f.nodes('raycast-text-field')[0]?.props.title !== 'Second' && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  assert.deepEqual(f.errors, [])
  await waitForForms(['Second', 'Middle', 'First'])
  assert.deepEqual(values(), ['fr', 'de', 'en'], 'reordering keyed siblings never shifts the unkeyed positional value')
  assert.equal(f.nodes('raycast-form')[1]?.props.formId, legacyIds[1])
  assert.equal(cache.get(legacyIds[0]!), original[0]!)
  assert.equal(cache.get(legacyIds[1]!), original[1]!)
  assert.equal(cache.get(legacyIds[2]!), original[2]!)
})

test('keyed Form contents mount once after host identity resolves', { timeout: 20000 }, async t => {
  const f = await fixture(t)
  const source = `
    const React = require('react')
    const { Form, Action, ActionPanel, List, useNavigation } = require('@raycast/api')
    function InstrumentedField({ onMount }) {
      React.useEffect(() => { onMount() }, [])
      return React.createElement(Form.Dropdown, { id: 'locale', title: 'Language', defaultValue: 'en' },
        React.createElement(Form.Dropdown.Item, { value: 'en', title: 'English' }))
    }
    function Screen() {
      const [mounts, setMounts] = React.useState(0)
      return React.createElement(React.Fragment, null,
        React.createElement(Form, { key: 'identified', actions: React.createElement(ActionPanel, null,
          React.createElement(Action.SubmitForm, { title: 'Save', onSubmit: () => {} })) },
          React.createElement(InstrumentedField, { onMount: () => setMounts(value => value + 1) })),
        React.createElement(List, null, React.createElement(List.Item, { title: 'Mounts ' + mounts })))
    }
    exports.default = function Root() {
      const { push } = useNavigation()
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Open Instrumented Form',
        actions: React.createElement(ActionPanel, null, React.createElement(Action, {
          title: 'Open Instrumented Form', onAction: () => push(React.createElement(Screen, { key: 'settings' }))
        })) }))
    }`
  f.select('form-identity-mount-once', source)
  await f.open()
  const beforePush = f.messages.length
  assert.equal((await f.act('Open Instrumented Form')).succeeded, true)
  const deadline = Date.now() + 3000
  while (!f.nodes('raycast-list-item').some(node => /^Mounts /.test(String(node.props.title))) && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  assert.deepEqual(f.errors, [])
  await new Promise(resolve => setTimeout(resolve, 100))
  const title = f.nodes('raycast-list-item').find(node => /^Mounts /.test(String(node.props.title)))?.props.title
  assert.equal(title, 'Mounts 1', 'the actual Form field subtree mounts only after its host identity is known')
  const committedRoots = f.messages.slice(beforePush).filter(message => message.root)
  assert.ok(committedRoots.length > 0, 'the pushed screen publishes a committed root projection')
  const projectedTypes: string[] = []
  const collectTypes = (node: unknown): void => {
    if (!node || typeof node !== 'object' || !('type' in node) || typeof node.type !== 'string') return
    projectedTypes.push(node.type)
    if ('children' in node && Array.isArray(node.children)) for (const child of node.children) collectTypes(child)
  }
  for (const message of committedRoots) collectTypes(message.root)
  assert.equal(projectedTypes.includes('tockteam-form-identity-probe'), false, 'the identity-only placeholder never reaches a published projection')
})

test('equal local Form keys under keyed parents remain distinct inside one pushed screen', { timeout: 20000 }, async t => {
  const f = await fixture(t)
  const source = `
    const React = require('react')
    const { Form, Action, ActionPanel, List, useNavigation } = require('@raycast/api')
    function Group({ name, initial }) {
      return React.createElement(Form, { key: 'shared', actions: React.createElement(ActionPanel, null,
        React.createElement(Action.SubmitForm, { title: 'Save ' + name, onSubmit: () => {} })) },
        React.createElement(Form.Dropdown, { id: 'locale', title: name, defaultValue: initial, storeValue: true },
          ...['en', 'fr', 'de'].map(value => React.createElement(Form.Dropdown.Item, { key: value, value, title: value }))))
    }
    function Screen() {
      return React.createElement(React.Fragment, null,
        React.createElement(Group, { key: 'alpha', name: 'Alpha', initial: 'en' }),
        React.createElement(Group, { key: 'beta', name: 'Beta', initial: 'en' }),
        React.createElement(List, null, React.createElement(List.Item, { title: 'Two keyed groups' })))
    }
    exports.default = function Root() {
      const { push } = useNavigation()
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Open Two Groups',
        actions: React.createElement(ActionPanel, null, React.createElement(Action, {
          title: 'Open Two Groups', onAction: () => push(React.createElement(Screen, { key: 'settings' }))
        })) }))
    }`
  f.select('same-local-form-key-under-keyed-groups', source)
  await f.open()
  assert.equal((await f.act('Open Two Groups')).succeeded, true)
  const waitFor = async (values: string[]) => {
    const deadline = Date.now() + 3000
    while (f.nodes('raycast-text-field').length !== 2 && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.deepEqual(f.errors, [])
    assert.deepEqual(f.nodes('raycast-text-field').map(node => node.props.value), values)
  }
  await waitFor(['en', 'en'])
  const ids = f.nodes('raycast-form').map(node => node.props.formId)
  assert.notEqual(ids[0], ids[1], 'the keyed parent scopes disambiguate the same local child Form key')
  await f.edit('locale', 'fr', 0)
  assert.equal((await f.act('Save Alpha')).succeeded, true)
  await f.edit('locale', 'de', 1)
  assert.equal((await f.act('Save Beta')).succeeded, true)

  await f.open()
  assert.equal((await f.act('Open Two Groups')).succeeded, true)
  await waitFor(['fr', 'de'])
  assert.notEqual(f.nodes('raycast-form')[0]?.props.formId, f.nodes('raycast-form')[1]?.props.formId)
})

test('keyed Forms below reordered unkeyed parent branches stay live-only', { timeout: 20000 }, async t => {
  const f = await fixture(t)
  const name = 'ambiguous-unkeyed-form-parents'
  const source = `
    const React = require('react')
    const { Form, Action, ActionPanel, List, useNavigation } = require('@raycast/api')
    function Group({ name, initial }) {
      return React.createElement(Form, { key: 'shared', actions: React.createElement(ActionPanel, null,
        React.createElement(Action.SubmitForm, { title: 'Save ' + name, onSubmit: () => {} })) },
        React.createElement(Form.Dropdown, { id: 'locale', title: name, defaultValue: initial, storeValue: true },
          ...['en', 'fr', 'de'].map(value => React.createElement(Form.Dropdown.Item, { key: value, value, title: value }))))
    }
    function Screen() {
      const [reversed, setReversed] = React.useState(false)
      const alpha = React.createElement(Group, { name: 'Alpha', initial: 'en' })
      const beta = React.createElement(Group, { name: 'Beta', initial: 'en' })
      return React.createElement(React.Fragment, null, ...(reversed ? [beta, alpha] : [alpha, beta]),
        React.createElement(List, null, React.createElement(List.Item, { title: 'Unkeyed branches', actions: React.createElement(ActionPanel, null,
          React.createElement(Action, { title: 'Reverse Groups', onAction: () => setReversed(value => !value) })) })))
    }
    exports.default = function Root() {
      const { push } = useNavigation()
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Open Unkeyed Groups',
        actions: React.createElement(ActionPanel, null, React.createElement(Action, {
          title: 'Open Unkeyed Groups', onAction: () => push(React.createElement(Screen, { key: 'settings' }))
        })) }))
    }`
  f.select(name, source)
  await f.open()
  assert.equal((await f.act('Open Unkeyed Groups')).succeeded, true)
  const route = createHash('sha256').update(JSON.stringify(['tockteam.form-route.v1', 'root', 'settings'])).digest('hex')
  const cache = f.cache(name)
  const oldIds = [0, 1].map(slot => `route:${route}:form:${slot}`)
  const oldValues = ['fr', 'de'].map(value => JSON.stringify([['locale', 'dropdown', value]]))
  oldIds.forEach((id, index) => cache.set(id, oldValues[index]!))

  await f.open()
  assert.equal((await f.act('Open Unkeyed Groups')).succeeded, true)
  const waitFor = async (titles: string[]) => {
    const deadline = Date.now() + 3000
    while (f.nodes('raycast-text-field').length !== 2 && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.deepEqual(f.errors, [])
    assert.deepEqual(f.nodes('raycast-text-field').map(node => node.props.title), titles)
  }
  await waitFor(['Alpha', 'Beta'])
  assert.deepEqual(f.nodes('raycast-text-field').map(node => node.props.value), ['en', 'en'], 'ambiguous keyed descendants ignore legacy slots and start from declared defaults')
  await f.edit('locale', 'fr', 0)
  assert.equal((await f.act('Save Alpha')).succeeded, true)
  await f.edit('locale', 'de', 1)
  assert.equal((await f.act('Save Beta')).succeeded, true)
  assert.deepEqual(oldIds.map(id => cache.get(id)), oldValues, 'ambiguous keyed descendants leave both old positional payloads untouched')

  const reversedSource = source.replace(
    "...(reversed ? [beta, alpha] : [alpha, beta])",
    "...(reversed ? [alpha, beta] : [beta, alpha])",
  )
  assert.notEqual(reversedSource, source)
  f.select(name, reversedSource)
  await f.open()
  assert.equal((await f.act('Open Unkeyed Groups')).succeeded, true)
  await waitFor(['Beta', 'Alpha'])
  assert.deepEqual(f.nodes('raycast-text-field').map(node => node.props.value), ['en', 'en'], 'reordering ambiguous unkeyed parent branches cannot transfer either sibling Form payload')
  assert.deepEqual(oldIds.map(id => cache.get(id)), oldValues)
})

test('root Forms keep legacy persistence while unnamed pushed Forms ignore and preserve old entries', { timeout: 20000 }, async t => {
 const f=await fixture(t)
 const source=`const React=require('react');const{Form,Action,ActionPanel,List,useNavigation}=require('@raycast/api');
 function Editor(){const{pop}=useNavigation();return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Save Editor',onSubmit:()=>pop()}))},React.createElement(Form.Dropdown,{id:'locale',defaultValue:'en',storeValue:true},...['en','fr','de'].map(value=>React.createElement(Form.Dropdown.Item,{key:value,value,title:value}))));}
 exports.default=function Root(){const{push}=useNavigation();return React.createElement(React.Fragment,null,React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Save Root',onSubmit:()=>{}}))},React.createElement(Form.Dropdown,{id:'root-choice',defaultValue:'en',storeValue:true},React.createElement(Form.Dropdown.Item,{value:'en',title:'en'}),React.createElement(Form.Dropdown.Item,{value:'fr',title:'fr'}))),React.createElement(List,null,React.createElement(List.Item,{title:'Editors',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Legacy Editor',onAction:()=>push(React.createElement(Editor))}),React.createElement(Action,{title:'Open Keyed Editor',onAction:()=>push(React.createElement(Editor,{key:'stable-editor'}))}))})));};`
 const until=async(predicate:()=>boolean,label:string)=>{const deadline=Date.now()+3000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),label);assert.deepEqual(f.errors,[])}
 const legacyPattern=/^:r[0-9a-z]+:$/
 f.select('legacy-keyed-form-boundary',source);await f.open()
 const rootId=f.nodes('raycast-form')[0].props.formId
 assert.match(rootId,legacyPattern,'the unkeyed root Form keeps its historical React ID')
 await f.edit('root-choice','fr');assert.equal((await f.act('Save Root')).succeeded,true)
 await f.open();assert.equal(f.field('root-choice').props.value,'fr','root Form restores through the legacy ID')
 assert.equal((await f.act('Open Legacy Editor')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1,'the unkeyed editor is rendered')
 const legacyId=f.nodes('raycast-form')[0].props.formId
 assert.match(legacyId,legacyPattern,'the unkeyed pushed Form keeps its historical React ID')
 const legacyCache=f.cache('legacy-keyed-form-boundary')
 legacyCache.set(legacyId,JSON.stringify([['locale','dropdown','fr']]))
 const oldBytes=legacyCache.get(legacyId)
 assert.equal(oldBytes,JSON.stringify([['locale','dropdown','fr']]),'seed a prior ambiguous legacy entry')
 assert.equal((await f.act('Save Editor')).succeeded,true);await until(()=>f.nodes('raycast-text-field').some(node=>node.props.id==='root-choice'),'the unnamed editor returns to root')
 assert.equal(legacyCache.get(legacyId),oldBytes,'submitting an unnamed pushed Form does not replace the old entry')
 assert.equal((await f.act('Open Keyed Editor')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1,'the keyed editor is rendered')
 const keyedId=f.nodes('raycast-form')[0].props.formId
 assert.notEqual(keyedId,legacyId,'keyed persistence must not alias the ambiguous legacy rN entry')
 assert.equal(f.field('locale').props.value,'en','keyed route ignores the old unkeyed route value')
 await f.edit('locale','de');assert.equal((await f.act('Save Editor')).succeeded,true);await until(()=>f.nodes('raycast-text-field').some(node=>node.props.id==='root-choice'),'the keyed editor returns to root')
 assert.equal(legacyCache.get(legacyId),oldBytes,'keyed writes leave the ambiguous legacy entry untouched')
 await f.open();assert.equal(f.field('root-choice').props.value,'fr','root legacy data survives the route write')
 assert.equal((await f.act('Open Legacy Editor')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1,'the legacy editor reopens')
 assert.equal(f.nodes('raycast-form')[0].props.formId,legacyId)
 assert.equal(f.field('locale').props.value,'en','the unnamed route ignores its ambiguous cached value on reentry')
 assert.equal(legacyCache.get(legacyId),oldBytes,'the prior record remains byte-for-byte available')
})

test('an unnamed pushed Form submits live values without persisting across pop, reentry or cold restart', { timeout: 20000 }, async t => {
 const f=await fixture(t)
 const source=`const React=require('react');const{Form,Action,ActionPanel,List,useNavigation}=require('@raycast/api');
 function Editor(){const{pop}=useNavigation();return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Save Editor',onSubmit:values=>{if(values.locale!=='fr')throw Error('Expected the live French selection');pop()}}))},React.createElement(Form.Dropdown,{id:'locale',defaultValue:'en',storeValue:true},...['en','fr','de'].map(value=>React.createElement(Form.Dropdown.Item,{key:value,value,title:value}))));}
 exports.default=function Root(){const{push}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Settings',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Editor',onAction:()=>push(React.createElement(Editor))}))}));};`
 const until=async(predicate:()=>boolean,label:string)=>{const deadline=Date.now()+3000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),label);assert.deepEqual(f.errors,[])}
 f.select('unnamed-pushed-form-live-only',source);await f.open()
 const openEditor=async()=>{assert.equal((await f.act('Open Editor')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1,'the unnamed editor is rendered')}
 await openEditor()
 const legacyId=f.nodes('raycast-form')[0].props.formId
 assert.match(legacyId,/^:r[0-9a-z]+:$/,'the live unnamed Form keeps its public React ID')
 assert.equal(f.field('locale').props.value,'en')
 await f.edit('locale','fr')
 assert.equal((await f.act('Save Editor')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===0,'accepted submission pops the editor')
 assert.equal(f.cache('unnamed-pushed-form-live-only').get(legacyId),undefined,'no legacy cache entry is created')
 await openEditor()
 assert.equal(f.field('locale').props.value,'en','reentry uses the declared default')
 assert.equal(f.cache('unnamed-pushed-form-live-only').get(legacyId),undefined,'reentry still has no stored entry')
 await f.edit('locale','fr')
 assert.equal((await f.act('Save Editor')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===0,'the second accepted submission pops the editor')
 await f.open()
 assert.ok(f.nodes('raycast-list-item').some(node=>node.props.title==='Settings'),'a cold start restores the parent screen')
 await openEditor()
 assert.equal(f.nodes('raycast-form')[0].props.formId,legacyId,'the same unnamed screen keeps its live React ID')
 assert.equal(f.field('locale').props.value,'en','cold restart does not restore a previous live submission')
 assert.equal(f.cache('unnamed-pushed-form-live-only').get(legacyId),undefined,'cold restart still has no stored entry')
})

test('a keyed pushed Form under an unnamed parent does not persist through the ambiguous ancestry', { timeout: 20000 }, async t => {
 const f=await fixture(t)
 const source=`const React=require('react');const{Form,Action,ActionPanel,List,useNavigation}=require('@raycast/api');
 function Editor(){const{pop}=useNavigation();return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Save Child',onSubmit:values=>{if(values.locale!=='fr')throw Error('Expected the live French selection');pop()}}))},React.createElement(Form.Dropdown,{id:'locale',defaultValue:'en',storeValue:true},...['en','fr'].map(value=>React.createElement(Form.Dropdown.Item,{key:value,value,title:value}))));}
 function Parent(){const{push}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Nested',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Child',onAction:()=>push(React.createElement(Editor,{key:'stable-child'}))}))}));}
 exports.default=function Root(){const{push}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Settings',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Parent',onAction:()=>push(React.createElement(Parent))}))}));};`
 const until=async(predicate:()=>boolean,label:string)=>{const deadline=Date.now()+3000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),label);assert.deepEqual(f.errors,[])}
 f.select('keyed-child-unnamed-parent',source);await f.open()
 assert.equal((await f.act('Open Parent')).succeeded,true);await until(()=>f.nodes('raycast-action').some(node=>node.props.title==='Open Child'),'the unnamed parent is rendered')
 assert.equal((await f.act('Open Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1,'the keyed child is rendered')
 const childId=f.nodes('raycast-form')[0].props.formId
 assert.equal(f.field('locale').props.value,'en')
 await f.edit('locale','fr');assert.equal((await f.act('Save Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===0,'the child submission pops to its parent')
 assert.equal(f.cache('keyed-child-unnamed-parent').get(childId),undefined,'a keyed child cannot persist below an unnamed ancestor')
 assert.equal((await f.act('Open Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1,'the keyed child is reopened')
 assert.match(f.nodes('raycast-form')[0].props.formId,/^:r[0-9a-z]+:$/)
 assert.equal(f.field('locale').props.value,'en','reopened keyed child uses its default under the same unnamed parent')
 assert.equal(f.cache('keyed-child-unnamed-parent').get(childId),undefined,'reopening the keyed child did not create a stored entry')
 await f.open()
 assert.equal((await f.act('Open Parent')).succeeded,true);await until(()=>f.nodes('raycast-action').some(node=>node.props.title==='Open Child'),'the unnamed parent reopens after restart')
 assert.equal((await f.act('Open Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1,'the keyed child reopens after restart')
 assert.equal(f.field('locale').props.value,'en','a keyed child under an unnamed ancestor starts fresh after a cold restart')
})

test('ambiguous legacy records stay untouched when unnamed screens edit, submit and reopen', { timeout: 20000 }, async t => {
 const f=await fixture(t)
 const source=`const React=require('react');const{Form,Action,ActionPanel,List,useNavigation}=require('@raycast/api');
 function Editor({id,title}){const{pop}=useNavigation();return React.createElement(Form,{key:id,actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Save '+title,onSubmit:()=>pop()}))},React.createElement(Form.Dropdown,{id,defaultValue:'en',storeValue:true},...['en','fr'].map(value=>React.createElement(Form.Dropdown.Item,{key:value,value,title:value}))));}
 function Screen(){return React.createElement(React.Fragment,null,React.createElement(Editor,{id:'valid-choice',title:'Valid'}),React.createElement(Editor,{id:'malformed-choice',title:'Malformed'}));}
 exports.default=function Root(){const{push}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Settings',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Editor',onAction:()=>push(React.createElement(Screen))}))}));};`
 const until=async(predicate:()=>boolean,label:string)=>{const deadline=Date.now()+3000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),label);assert.deepEqual(f.errors,[])}
 f.select('ambiguous-legacy-payloads',source);await f.open()
 assert.equal((await f.act('Open Editor')).succeeded,true);await until(()=>f.nodes('raycast-form').length===2,'both Forms on the unnamed screen are rendered')
 const formIds=f.nodes('raycast-form').map(node=>node.props.formId),cache=f.cache('ambiguous-legacy-payloads')
 assert.ok(formIds.every(id=>/^:r[0-9a-z]+:$/.test(id)),'the Form IDs come from live unnamed Forms')
 const valid=JSON.stringify([['valid-choice','dropdown','fr']]),malformed='{"form":not-json'
 cache.set(formIds[0],valid);cache.set(formIds[1],malformed)
 const savedPayload=f.payloads('ambiguous-legacy-payloads')
 assert.equal(f.field('valid-choice').props.value,'en','a saved ambiguous value is ignored')
 assert.equal(f.field('malformed-choice').props.value,'en','malformed ambiguous data is ignored')
 await f.edit('valid-choice','fr');assert.equal((await f.act('Save Valid')).succeeded,true);await until(()=>f.nodes('raycast-form').length===0,'the edited screen is popped')
 assert.deepEqual(f.payloads('ambiguous-legacy-payloads'),savedPayload,'editing and accepted submission leave every saved payload file byte-for-byte unchanged')
 await f.open()
 assert.deepEqual(f.payloads('ambiguous-legacy-payloads'),savedPayload,'cold restart preserves every saved payload byte')
 assert.equal((await f.act('Open Editor')).succeeded,true);await until(()=>f.nodes('raycast-form').length===2,'the screen is reopened')
 assert.equal(f.field('valid-choice').props.value,'en','reopening does not borrow the valid old value')
 assert.equal(f.field('malformed-choice').props.value,'en','reopening does not parse or borrow malformed old data')
 assert.deepEqual(f.payloads('ambiguous-legacy-payloads'),savedPayload,'cold reentry preserves valid and malformed old payloads byte-for-byte')
 assert.equal(cache.get(formIds[0]),valid);assert.equal(cache.get(formIds[1]),malformed,'both prior legacy records remain readable')
})

test('keyed Form identity slots are bounded for the full lifetime of a mounted screen', { timeout: 45000 }, async t => {
 const f=await fixture(t)
 const source=`const React=require('react');const{Form,Action,ActionPanel,List,useNavigation}=require('@raycast/api');
 function Screen(){const[batch,setBatch]=React.useState(0);return React.createElement(React.Fragment,null,...Array.from({length:64},(_,index)=>React.createElement(Form,{key:batch+':'+index})),React.createElement(List,null,React.createElement(List.Item,{title:'Batch '+batch,actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Next Batch',onAction:()=>setBatch(value=>value+1)}))})));}
 exports.default=function Root(){const{push}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Open Keyed Screen',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Keyed Screen',onAction:()=>push(React.createElement(Screen,{key:'long-lived-screen'}))}))}));};`
 const until=async(predicate:()=>boolean,label:string)=>{const deadline=Date.now()+5000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate(),`${label}: ${f.errors.join('; ')}`);assert.deepEqual(f.errors,[])}
 f.select('bounded-keyed-form-slots',source);await f.open()
 assert.equal((await f.act('Open Keyed Screen')).succeeded,true)
 await until(()=>f.nodes('raycast-form').length===64,'the keyed screen renders 64 empty Forms')
 // Each committed batch remounts 64 distinct Forms while the keyed screen stays mounted.
 for(let batch=1;batch<128;batch++){
  assert.equal((await f.act('Next Batch')).succeeded,true)
  await until(()=>f.nodes('raycast-list-item')[0]?.props.title===`Batch ${batch}`&&f.nodes('raycast-form').length===64,`batch ${batch} commits within the ordinary projection bound`)
 }
 const next=f.nodes('raycast-action').find(node=>node.props.title==='Next Batch')
 assert.ok(next,'the screen remains actionable at the 8,192-slot boundary')
 f.manager.send(owner,{sessionId:f.latest().sessionId,revision:f.latest().revision,eventId:next.props.actionEventId,kind:'action'})
 const deadline=Date.now()+5000
 while(f.errors.length===0&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10))
 assert.match(f.errors.join('\n'),/Form identity limit exceeded/,'the 129th batch is rejected before allocating another Form slot')
})

test('only complete bounded keyed ancestry creates a persistent route, including explicit empty keys', { timeout: 20000 }, async t => {
 const f=await fixture(t)
 const until=async(predicate:()=>boolean)=>{const deadline=Date.now()+3000;while(!predicate()&&!f.errors.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(predicate());assert.deepEqual(f.errors,[])}
 for(const [index,keys] of [[null,'child'],['parent',null],['parent','🌿'.repeat(1025)],['','']].entries()){
  const source=`const React=require('react');const{Form,Action,ActionPanel,List,useNavigation}=require('@raycast/api');const keys=${JSON.stringify(keys)};
   function Editor(){const{pop}=useNavigation();return React.createElement(React.StrictMode,null,React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Save',onSubmit:pop}))},React.createElement(Form.Dropdown,{id:'locale',defaultValue:'en',storeValue:true},...['en','fr'].map(value=>React.createElement(Form.Dropdown.Item,{key:value,value,title:value})))));}
   function Parent(){const{push}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Parent',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Child',onAction:()=>push(React.createElement(Editor,keys[1]===null?{}:{key:keys[1]}))}))}));}
   exports.default=function Root(){const{push}=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Open Parent',onAction:()=>push(React.createElement(Parent,keys[0]===null?{}:{key:keys[0]}))}))}));};`
  f.select(`bounded-route-${index}`,source);await f.open()
  assert.equal((await f.act('Open Parent')).succeeded,true);await until(()=>f.nodes('raycast-action').some(node=>node.props.title==='Open Child'))
  assert.equal((await f.act('Open Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1)
  const id=f.nodes('raycast-form')[0].props.formId
  assert.match(id,index===3?/^route:[0-9a-f]{64}:form:0$/:/^:r[0-9a-z]+:$/)
  if(index!==3){
   await f.edit('locale','fr');assert.equal((await f.act('Save')).succeeded,true);await until(()=>f.nodes('raycast-form').length===0)
   assert.equal(f.cache(`bounded-route-${index}`).get(id),undefined,'incomplete or oversized ancestry must not save choices')
   await f.open()
   assert.equal((await f.act('Open Parent')).succeeded,true);await until(()=>f.nodes('raycast-action').some(node=>node.props.title==='Open Child'))
   assert.equal((await f.act('Open Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1)
   assert.equal(f.field('locale').props.value,'en','unidentified ancestry uses defaults after a cold restart')
  }
  if(index===3){
   await f.edit('locale','fr');assert.equal((await f.act('Save')).succeeded,true);await until(()=>f.nodes('raycast-form').length===0)
   assert.equal((await f.act('Open Child')).succeeded,true);await until(()=>f.nodes('raycast-form').length===1)
   assert.equal(f.nodes('raycast-form')[0].props.formId,id);assert.equal(f.field('locale').props.value,'fr','empty explicit keys restore under StrictMode without consuming another Form slot')
  }
 }
})
