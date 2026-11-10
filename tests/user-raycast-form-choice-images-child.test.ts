import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { test } from 'node:test'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const nodePath = resolve('.stage/node-runtime/bin/node')
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

test('public Form dropdown and tag picker items preserve image icons in the child projection', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-form-choice-images-public-red-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let pid: number | undefined
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'choice.png'), png)
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Form,Icon,Image,Color,Action,ActionPanel,List}=require('@raycast/api');const image={source:{light:'choice.png',dark:'dark.png'},fallback:{light:'fallback.png',dark:'fallback.png'},mask:Image.Mask.Circle,tintColor:{light:Color.Red,dark:Color.Blue}};exports.default=()=>{const[answer,setAnswer]=React.useState('');const[locale,setLocale]=React.useState('en');const[colors,setColors]=React.useState(['red']);const localeRef=React.useRef(null);const colorsRef=React.useRef(null);return React.createElement(React.Fragment,null,React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Submit Form',onSubmit:values=>setAnswer(JSON.stringify(values))}),React.createElement(Action,{title:'Reset Choices',onAction:()=>{localeRef.current.reset();colorsRef.current.reset()}}))},React.createElement(Form.Dropdown,{id:'locale',title:'Language',value:locale,defaultValue:'en',ref:localeRef,onChange:value=>{setLocale(value);setAnswer('Dropdown '+value)}},React.createElement(Form.Dropdown.Section,{title:'Languages'},React.createElement(Form.Dropdown.Item,{value:'en',title:'English',icon:image,keywords:['first','second']}),React.createElement(Form.Dropdown.Item,{value:'built-in',title:'Built In',icon:Icon.Star}),React.createElement(Form.Dropdown.Item,{value:'emoji',title:'Emoji',icon:'🌱'}),React.createElement(Form.Dropdown.Item,{value:'none',title:'No Icon',icon:null}))),React.createElement(Form.TagPicker,{id:'colors',title:'Colors',value:colors,defaultValue:['red'],ref:colorsRef,onChange:value=>{setColors(value);setAnswer('Tags '+JSON.stringify(value))}},React.createElement(Form.TagPicker.Item,{value:'red',title:'Red',icon:image}),React.createElement(Form.TagPicker.Item,{value:'blue',title:'Blue',icon:'🔵'}))),React.createElement(List,null,React.createElement(List.Item,{title:answer})));};`
    new Script(source, { filename: 'form-choice-images.js' })
    writeFileSync(join(folder, 'assets', 'dark.png'), png)
    writeFileSync(join(folder, 'assets', 'fallback.png'), png)
    writeFileSync(join(folder, 'form.js'), source)
    const aliases = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{FormDropdown,FormDropdownItem,FormTagPicker,FormTagPickerItem}=require('@raycast/api');const image={source:{light:'choice.png',dark:'dark.png'}};exports.default=()=>React.createElement(React.Fragment,null,React.createElement(FormDropdown,{id:'locale',title:'Language',defaultValue:'en'},React.createElement(FormDropdownItem,{value:'en',title:'English',icon:image})),React.createElement(FormTagPicker,{id:'colors',title:'Colors',defaultValue:['red']},React.createElement(FormTagPickerItem,{value:'red',title:'Red',icon:image})));`
    new Script(aliases, { filename: 'form-choice-aliases.js' })
    writeFileSync(join(folder, 'aliases.js'), aliases)
    const names = ['form', 'aliases']
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'form-choice-image-public', title: 'Form Choice Image Public', commands: names.map(name => ({ name, title: name, mode: 'view' })) }))
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'form'); install.approve(selected.digest); install.enable()
    const startup = manager.start({ webContentsId: 151 }); pid = manager.childPid
    assert.ok(pid, 'The public Form choice fixture starts in its owned first-party process group')
    t.diagnostic(`Owned public Form choice image fixture process group: ${pid}`)
    await startup
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    const items: Node[] = []
    const collect = (node: Node): void => { if (node.type === 'raycast-form-dropdown-item') items.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
    collect(ready.root)
    assert.equal(items.length, 6)
    assert.deepEqual(items.map(item => item.props.value), ['en', 'built-in', 'emoji', 'none', 'red', 'blue'])
    for (const item of [items[0]!, items[4]!]) {
      assert.equal(item.props.iconLight, data)
      assert.equal(item.props.iconDark, data)
      assert.equal(Object.hasOwn(item.props, 'icon'), false)
    }
    assert.deepEqual(items[0]!.props.keywords, JSON.stringify(['first', 'second']))
    assert.equal(items[0]!.props.iconFallbackLight, data)
    assert.equal(items[0]!.props.iconFallbackDark, data)
    assert.equal(items[0]!.props.iconMask, 'circle')
    assert.equal(items[0]!.props.iconTintLight, 'raycast-red')
    assert.equal(items[0]!.props.iconTintDark, 'raycast-blue')
    assert.match(String(items[1]!.props.iconLight), /^data:image\/svg\+xml;base64,/u)
    assert.equal(items[1]!.props.iconRenderingLight, 'template')
    assert.match(Buffer.from(String(items[2]!.props.iconLight).split(',')[1]!, 'base64').toString(), /🌱/u)
    assert.equal(Object.hasOwn(items[3]!.props, 'iconLight'), false)
    const fields: Node[] = []
    const collectFields = (node: Node): void => { if (node.type === 'raycast-text-field') fields.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collectFields(child) }
    collectFields(ready.root)
    const dropdown = fields.find(field => field.props.fieldKind === 'dropdown')!
    const tags = fields.find(field => field.props.fieldKind === 'tagpicker')!
    await manager.send({ webContentsId: 151 }, { kind: 'fieldChanged', requestId: 'choice-dropdown', revision: ready.revision, eventId: String(dropdown.props.fieldEventId), value: 'built-in', sessionId: ready.sessionId })
    for (let attempt = 0; attempt < 100 && !messages.some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
    const dropdownPatch = messages.findLast(message => message.type === 'patch')
    assert.ok(dropdownPatch, 'Changing a Form dropdown publishes an updated projection')
    const refresh = (root: Node): Node[] => { const found: Node[] = []; const visit = (node: Node): void => { if (node.type === 'raycast-form-dropdown-item') found.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') visit(child) }; visit(root); return found }
    assert.equal(refresh(dropdownPatch.root)[0]!.props.iconLight, data)
    const latestTags = fields.find(field => field.props.fieldKind === 'tagpicker')!
    await manager.send({ webContentsId: 151 }, { kind: 'fieldChanged', requestId: 'choice-tags', revision: dropdownPatch.revision, eventId: String(latestTags.props.fieldEventId), value: ['red', 'blue'], sessionId: ready.sessionId })
    for (let attempt = 0; attempt < 100 && messages.filter(message => message.type === 'patch').length < 2; attempt++) await new Promise(resolve => setTimeout(resolve, 10))
    const tagPatch = messages.findLast(message => message.type === 'patch')
    assert.ok(tagPatch, 'Changing a Form tag picker publishes an updated projection')
    assert.deepEqual(tagPatch.root.children[0].children.filter((node: Node) => node.type === 'raycast-text-field').find((field: Node) => field.props.fieldKind === 'tagpicker')!.props.value, ['red', 'blue'])
    assert.equal(refresh(tagPatch.root)[0]!.props.iconLight, data)
    const actionNodes: Node[] = []; const collectActions = (node: Node): void => { if (node.type === 'raycast-action') actionNodes.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collectActions(child) }; collectActions(tagPatch.root)
    const submit = actionNodes.find(action => action.props.title === 'Submit Form')!
    const beforeSubmit = messages.length
    await manager.send({ webContentsId: 151 }, { kind: 'action', revision: tagPatch.revision, eventId: String(submit.props.actionEventId), sessionId: ready.sessionId })
    for (let attempt = 0; attempt < 100 && !messages.slice(beforeSubmit).some(message => message.type === 'outcome'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
    assert.equal(messages.slice(beforeSubmit).find(message => message.type === 'outcome')?.succeeded, true, 'The form submits the selected dropdown and ordered tag array')
    let submitted = messages.findLast(message => message.type === 'patch')
    const submittedText: Node[] = []; const collectText = (node: Node): void => { if (node.type === 'raycast-list-item') submittedText.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collectText(child) }; collectText(submitted.root)
    assert.equal(submittedText[0]!.props.title, JSON.stringify({ locale: 'built-in', colors: ['red', 'blue'] }))
    const reset = actionNodes.find(action => action.props.title === 'Reset Choices')!
    const beforeReset = messages.length
    await manager.send({ webContentsId: 151 }, { kind: 'action', revision: submitted.revision, eventId: String(reset.props.actionEventId), sessionId: ready.sessionId })
    for (let attempt = 0; attempt < 100 && !messages.slice(beforeReset).some(message => message.type === 'patch'); attempt++) await new Promise(resolve => setTimeout(resolve, 10))
    const resetPatch = messages.findLast(message => message.type === 'patch'); assert.ok(resetPatch, 'Reset restores both choice defaults')
    const resetFields: Node[] = []; const collectResetFields = (node: Node): void => { if (node.type === 'raycast-text-field') resetFields.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collectResetFields(child) }; collectResetFields(resetPatch.root)
    assert.equal(resetFields.find(field => field.props.fieldKind === 'dropdown')!.props.value, 'en')
    assert.deepEqual(resetFields.find(field => field.props.fieldKind === 'tagpicker')!.props.value, ['red'])
    assert.equal(refresh(resetPatch.root)[0]!.props.iconLight, data)
    assert.equal(messages.some(message => message.type === 'native'), false, 'Form choice image projection invokes no native callbacks')
    assert.equal(JSON.stringify(ready.root).includes(root), false, 'Form choice projection does not expose fixture paths')
  } finally {
    await manager.close()
    if (pid) { children.capture(pid!).assertRetired(); t.diagnostic(`Stopped public Form choice image fixture process group: ${pid}`) }
    rmSync(root, { recursive: true, force: true })
    t.diagnostic(`Removed public Form choice image fixture root: ${root}`)
  }
  const aliasRoot = mkdtempSync(join(tmpdir(), 'tockteam-raycast-form-choice-aliases-'))
  const aliasFolder = join(aliasRoot, 'source'), aliasRuntime = join(aliasRoot, 'runtime'), aliasInstall = new UserRaycastInstall(join(aliasRoot, 'installed'))
  const aliasMessages: any[] = [], aliasManager = new UserRaycastManager({ install: aliasInstall, runtime: aliasRuntime, nodePath, artifact, onMessage: (_owner, message) => aliasMessages.push(message) })
  let aliasPid: number | undefined
  try {
    mkdirSync(aliasFolder); mkdirSync(join(aliasFolder, 'assets')); writeFileSync(join(aliasFolder, 'assets', 'choice.png'), png); writeFileSync(join(aliasFolder, 'assets', 'dark.png'), png)
    const aliases = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{FormDropdown,FormDropdownItem,FormTagPicker,FormTagPickerItem}=require('@raycast/api');const image={source:{light:'choice.png',dark:'dark.png'}};exports.default=()=>React.createElement(React.Fragment,null,React.createElement(FormDropdown,{id:'locale',title:'Language',defaultValue:'en'},React.createElement(FormDropdownItem,{value:'en',title:'English',icon:image})),React.createElement(FormTagPicker,{id:'colors',title:'Colors',defaultValue:['red']},React.createElement(FormTagPickerItem,{value:'red',title:'Red',icon:image})));`
    new Script(aliases, { filename: 'form-choice-aliases.js' }); writeFileSync(join(aliasFolder, 'aliases.js'), aliases)
    writeFileSync(join(aliasFolder, 'package.json'), JSON.stringify({ name: 'form-choice-image-aliases', title: 'Form Choice Image Aliases', commands: [{ name: 'aliases', title: 'Aliases', mode: 'view' }] }))
    await buildUserRaycast(aliasRuntime)
    const selected = aliasInstall.prepare(aliasFolder, 'aliases'); aliasInstall.approve(selected.digest); aliasInstall.enable()
    const startup = aliasManager.start({ webContentsId: 152 }); aliasPid = aliasManager.childPid
    assert.ok(aliasPid); t.diagnostic(`Owned public Form choice aliases process group: ${aliasPid}`); await startup
    const aliasReady = aliasMessages.find(message => message.type === 'ready'); assert.ok(aliasReady)
    const aliasItems: Node[] = []; const visit = (node: Node): void => { if (node.type === 'raycast-form-dropdown-item') aliasItems.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') visit(child) }; visit(aliasReady.root)
    assert.equal(aliasItems.length, 2); assert.ok(aliasItems.every(item => item.props.iconLight === data && item.props.iconDark === data))
  } finally {
    await aliasManager.close()
    if (aliasPid) { children.capture(aliasPid!).assertRetired(); t.diagnostic(`Stopped public Form choice aliases process group: ${aliasPid}`) }
    rmSync(aliasRoot, { recursive: true, force: true }); t.diagnostic(`Removed public Form choice alias fixture root: ${aliasRoot}`)
  }
})
