import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { isUserRaycastViewMessage, isUserRaycastLaunchInfo } from '../src/user-raycast-contract.ts'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

const {JSDOM}=createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json',import.meta.url))('jsdom')
const flush=()=>new Promise(resolve=>setImmediate(resolve)),digest='a'.repeat(64)

test('only the current installed command metadata updates inert subtitle text without replacing its controls',async t=>{
  const dom=new JSDOM('<!doctype html><html><body></body></html>'),document=dom.window.document as Document;let emit:(message:any)=>void=()=>{}
  const launch={digest,command:'run',title:'Owned Command',subtitle:'Manifest Default',arguments:[{name:'query',type:'text',placeholder:'Query',required:false}]}
  const bridge={userRaycastState:async()=>({installed:true,enabled:true,digest,hasPrevious:false,launch}),onUserRaycastView:(callback:any)=>{emit=callback;return()=>{}},userRaycastClose:async()=>{}} as unknown as LauncherPreloadBridge
  const view=createUserRaycastView(document,bridge,()=>{});document.body.append(view.element);const media=createUserRaycastMediaQueries(document);t.after(()=>{view.dispose();dom.window.close()});await flush()
  const label=document.querySelector('[data-user-raycast-command-subtitle]');assert.ok(label,'The installed command needs its visible subtitle');assert.equal(label.textContent,'Manifest Default')
  const input=document.querySelector<HTMLInputElement>('[aria-label="Query"]')!;input.value='Keep Draft';input.focus();input.setSelectionRange(2,4)
  const metadata={type:'metadata',extensionId:'metadata-fixture',sessionId:'owned',revision:0,digest,command:'run',subtitle:'<img src=x> Owned 李'}
  assert.equal(isUserRaycastViewMessage(metadata),true);emit(metadata);await flush();assert.equal(label.textContent,metadata.subtitle);assert.equal(media.querySelector('img'),null);assert.equal(document.querySelector('[aria-label="Query"]'),input);assert.equal(input.value,'Keep Draft');assert.equal(document.activeElement,input);assert.equal(input.selectionStart,2)
  for(const patch of [{digest:'b'.repeat(64)},{command:'other'}])emit({...metadata,...patch,subtitle:'Foreign'});await flush();assert.equal(label.textContent,metadata.subtitle)
  emit({type:'ready',extensionId:'metadata-fixture',sessionId:'owned',revision:0,root:{type:'root',props:{},children:[]}});emit({...metadata,sessionId:'retired',subtitle:'Retired'});await flush();assert.equal(label.textContent,metadata.subtitle)
  emit({...metadata,subtitle:''});await flush();assert.equal(label.textContent,'');assert.equal((label as HTMLElement).hidden,true)
  view.dispose();emit({...metadata,subtitle:'Detached'});await flush();assert.equal(label.textContent,'')
})

test('a completed no-view owner cannot hide the next run’s startup subtitle', async t => {
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document; let emit: (message: any) => void = () => {}
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, mode: 'no-view', launch: { digest, command: 'run', title: 'Owned Command', subtitle: 'Default', arguments: [] } }), onUserRaycastView: (callback: any) => { emit = callback; return () => {} }, userRaycastClose: async () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const identity = { extensionId: 'metadata-fixture', revision: 0 }, root = { type: 'root', props: {}, children: [] }, label = document.querySelector('[data-user-raycast-command-subtitle]')!
  emit({ ...identity, sessionId: 'first', type: 'ready', root }); emit({ ...identity, sessionId: 'second', type: 'metadata', digest, command: 'run', subtitle: 'Too Early' }); assert.equal(label.textContent, 'Default')
  emit({ ...identity, sessionId: 'first', type: 'outcome', eventId: 'run', succeeded: true, message: '' })
  emit({ ...identity, sessionId: 'second', type: 'metadata', digest, command: 'run', subtitle: 'Second Startup' }); assert.equal(label.textContent, 'Second Startup')
  emit({ ...identity, sessionId: 'second', type: 'ready', root }); emit({ ...identity, sessionId: 'first', type: 'metadata', digest, command: 'run', subtitle: 'Retired' }); assert.equal(label.textContent, 'Second Startup')
})

test('a fast no-view terminal result survives a later launch acknowledgement', async t => {
  for (const succeeded of [true, false]) await t.test(succeeded ? 'success' : 'failure', async t => {
    const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document, acknowledgement = Promise.withResolvers<void>(); let emit: (message: any) => void = () => {}
    const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, mode: 'no-view', launch: { digest, command: 'run', title: 'Owned Command', arguments: [] } }), onUserRaycastView: (callback: any) => { emit = callback; return () => {} }, userRaycastOpen: () => acknowledgement.promise, userRaycastClose: async () => {} } as unknown as LauncherPreloadBridge
    const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
    view.element.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
    const identity = { extensionId: 'metadata-fixture', sessionId: 'fast', revision: 0 }, expected = succeeded ? 'Command Complete' : 'First-party command failed'
    emit({ ...identity, type: 'ready', root: { type: 'root', props: {}, children: [] } }); emit({ ...identity, type: 'outcome', eventId: 'run', succeeded, message: succeeded ? '' : expected }); assert.ok(view.element.textContent?.includes(expected))
    acknowledgement.resolve(); await flush(); assert.ok(view.element.textContent?.includes(expected), 'The launch receipt must not erase an already received terminal result')
    if (!succeeded) assert.equal(userRaycastUnhiddenAlert(view.element)?.textContent, expected)
  })
})

test('subtitle projections and launch declarations stay bounded exact data',()=>{
  const launch={digest,command:'run',title:'Owned',subtitle:'字'.repeat(170),arguments:[]};assert.equal(isUserRaycastLaunchInfo(launch),true)
  for(const subtitle of [null,1,'字'.repeat(171),'\ud800','a\0b'])assert.equal(isUserRaycastLaunchInfo({...launch,subtitle}),false)
  const metadata={type:'metadata',extensionId:'metadata-fixture',sessionId:'owned',revision:0,digest,command:'run',subtitle:null};assert.equal(isUserRaycastViewMessage(metadata),true)
  for(const patch of [{subtitle:'x'.repeat(513)},{subtitle:{}},{command:'../other'},{digest:'bad'},{path:'/private/no'},{arguments:{query:'no'}}])assert.equal(isUserRaycastViewMessage({...metadata,...patch}),false)
})
