import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const command = { name:'picker-placement', title:'Check Picker Placement', mode:'view' }
const optionCount = 130
const commandSource = `const React = require('react')
const { Action, ActionPanel, Form, environment } = require('@raycast/api')
const h = React.createElement
const choices = Array.from({ length: ${optionCount} }, (_, index) => String(index + 1).padStart(3, '0'))
const descriptions = prefix => choices.slice(0, 14).map(number =>
  h(Form.Description, { key: prefix + number, title: prefix + ' ' + number, text: 'Picker placement test field' }))
globalThis.fetch = () => { throw Error('Network is outside this fixture') }
exports.default = props => {
  if (environment.commandName !== 'picker-placement' || props.launchType !== 'userInitiated') throw Error('Unexpected fixture launch')
  const [result, setResult] = React.useState({ count: 0 })
  const actions = h(ActionPanel, null, h(Action.SubmitForm, {
    title: 'Submit Picker Values',
    onSubmit(values) {
      setResult(previous => ({ count: previous.count + 1, language: values.languages, tags: values.categories }))
    },
  }))
  return h(Form, { actions },
    h(Form.Description, { title: 'Result', text: JSON.stringify(result) }),
    ...descriptions('First Section'),
    h(Form.Dropdown, { id: 'languages', title: 'Language', defaultValue: '002' },
      ...choices.map(number => h(Form.Dropdown.Item, { key: number, value: number, title: 'Language ' + number }))),
    ...descriptions('Middle Section'),
    h(Form.TagPicker, { id: 'categories', title: 'Categories', defaultValue: ['001','002'] },
      ...choices.map(number => h(Form.TagPicker.Item, { key: number, value: number, title: 'Category ' + number }))),
    ...descriptions('Last Section'))
}
`

export function preparePickerPlacementProof(fixture,userData) {
  const write = (name,bytes) => writeFileSync(join(fixture,name),bytes,{flag:'wx',mode:0o600})
  write('package.json',JSON.stringify({name:'owned-picker-placement',title:'Picker Placement Fixture',author:'First-Party Fixture',commands:[command]}))
  write(command.name+'.js',commandSource)
  const install=new UserRaycastInstall(join(userData,'launcher','user-raycast-install'))
  const candidate=install.prepare(fixture,command.name)
  install.approve(candidate.digest)
  install.enable()
  assert.equal(install.status().digest,candidate.digest)
  assert.equal(install.status().enabled,true)
  assert.equal(install.launchInfo()?.command,command.name)
  return { fixture, install, identity:{installationId:'legacy',digest:candidate.digest,command:command.name,
    title:command.title,extensionTitle:candidate.title,sourceSeal:fingerprintMacBundle(fixture)} }
}

const property = (node,name) => node.properties?.find(entry=>entry.name===name)?.value
const targets = value => value?.relatedNodes?.map(node=>node.idref).filter(Boolean) ?? []

function inspectLauncherWindow(expectedUrl) {
  const require = process.getBuiltinModule('module').createRequire(process.execPath)
  const { BrowserWindow, screen } = require('electron')
  const windows = BrowserWindow.getAllWindows()
  const launchers = windows.filter(window => window.webContents.getURL() === expectedUrl)
  if (launchers.length !== 1) throw Error('Expected one exact owned launcher window')
  const window = launchers[0]
  const bounds = window.getBounds()
  const content = window.getContentBounds()
  const display = screen.getDisplayMatching(bounds)
  return { succeeded:true, pid:process.pid, executable:process.execPath,
    id:window.id, bounds, content, focused:window.isFocused(), focusable:window.isFocusable(),
    visible:window.isVisible(), applicationFocusedWindows:windows.filter(item=>item.isFocused()).length,
    displayId:display.id, workArea:display.workArea }
}

export async function runPickerPlacementProof(page,{fixtures,phase,shot,activeChildren,cdp,evaluateMain}) {
  const { fixture,install,identity }=fixtures
  assert.deepEqual(fingerprintMacBundle(fixture),identity.sourceSeal)
  phase('picker-placement-launch')
  const search=page.locator('#launcher-search')
  await search.waitFor({state:'visible'})
  await search.fill(identity.title)
  const row=page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"]`)
  await row.and(page.locator('[aria-selected="true"]')).waitFor({state:'visible'})
  await search.press('Enter')
  const [child]=await waitFor(activeChildren,children=>children.length===1,15000)
  assert.ok(typeof child==='string'&&child.length>0)
  const form=page.getByRole('form',{name:'Extension Form',exact:true})
  await form.waitFor({state:'visible'})
  const launch=await page.evaluate(()=>window.tockteamLauncher.userRaycastState())
  assert.deepEqual([launch.selectedId,launch.digest,launch.launch.command],[identity.installationId,identity.digest,identity.command])
  assert.deepEqual([install.status().digest,install.launchInfo()?.command],[identity.digest,identity.command])
  assert.deepEqual(await page.evaluate(()=>[typeof window.require,typeof window.process]),['undefined','undefined'])
  assert.equal(await form.locator('select:visible').count(),0)
  assert.deepEqual(activeChildren(),[child])

  phase('picker-placement-native-viewport')
  const windowBefore=await evaluateMain(inspectLauncherWindow,[page.url()],'read-inactive-picker-window')
  assert.deepEqual([windowBefore.visible,windowBefore.focused,windowBefore.focusable,windowBefore.applicationFocusedWindows],[true,false,false,0])
  assert.deepEqual([windowBefore.content.width,windowBefore.content.height],[750,475])
  await cdp.send('Emulation.clearDeviceMetricsOverride')
  await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,windowBefore.content)
  const nativeViewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight,deviceScaleFactor:devicePixelRatio}))
  assert.ok(nativeViewport.deviceScaleFactor>0)
  await cdp.send('Accessibility.enable')
  const observations=[]
  const combo=name=>form.getByRole('combobox',{name,exact:true})

  async function openAligned(input,alignment) {
    await input.focus()
    await input.evaluate(async (node,block) => {
      node.closest('[data-slot="form-picker"]').scrollIntoView({block,inline:'nearest',behavior:'instant'})
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    },alignment)
    assert.equal(await input.evaluate(node=>document.activeElement===node),true)
    await input.press('Enter')
    await page.waitForFunction(id=>document.getElementById(id)?.getAttribute('aria-expanded')==='true',await input.getAttribute('id'))
  }

  async function placement(name,alignment) {
    const input=combo(name)
    await openAligned(input,alignment)
    const view=await input.evaluate(node=>{
      const box=element=>{
        const {top,right,bottom,left,width,height}=element.getBoundingClientRect()
        return {top,right,bottom,left,width,height}
      }
      const list=document.getElementById(node.getAttribute('aria-controls')),panel=list.parentElement
      const id=node.getAttribute('aria-activedescendant')
      return {list:list.id, active:id, activeLabel:document.getElementById(id)?.textContent?.trim(),
        anchor:box(node.closest('[data-slot="form-picker"]')), panel:box(panel),
        scrollHeight:panel.scrollHeight,clientHeight:panel.clientHeight,
        visibleOptions:list.querySelectorAll('[role="option"]').length, countLabel:list.querySelector('nav span')?.textContent,
        selected:[...list.querySelectorAll('[role="option"][aria-selected="true"]')].map(item=>item.textContent.trim()),
      }
    })
    const {anchor,panel}=view
    assert.ok(anchor.top>=0&&anchor.bottom<=nativeViewport.height)
    assert.ok(panel.left>=7.5&&panel.right<=nativeViewport.width-7.5&&panel.top>=7.5&&panel.bottom<=nativeViewport.height-7.5)
    assert.ok(panel.width>0&&panel.height>0&&panel.height<=320.5)
    const direction=panel.bottom<=anchor.top?'up':panel.top>=anchor.bottom?'down':'overlap'
    assert.equal(direction,alignment==='start'?'down':'up')
    const gap=direction==='up'?anchor.top-panel.bottom:panel.top-anchor.bottom
    assert.ok(Math.abs(gap-4)<0.6)
    assert.ok(view.scrollHeight>view.clientHeight)
    assert.deepEqual([view.visibleOptions,view.countLabel],[64,'1–64 of '+optionCount])
    const dropdown=name==='Language'
    assert.deepEqual(view.selected,dropdown?['Language 002']:['Category 001','Category 002'])
    assert.ok(view.active&&view.activeLabel)

    const {nodes}=await cdp.send('Accessibility.getFullAXTree')
    const find=(role,label)=>nodes.filter(node=>!node.ignored&&node.role?.value===role&&node.name?.value===label)
    const combobox=find('combobox',name),listbox=find('listbox',name)
    assert.deepEqual([combobox.length,listbox.length],[1,1])
    assert.equal(property(combobox[0],'expanded')?.value,true)
    assert.equal(property(combobox[0],'focused')?.value,true)
    assert.deepEqual(targets(property(combobox[0],'controls')),[view.list])
    assert.deepEqual(targets(property(combobox[0],'activedescendant')),[view.active])
    assert.equal(property(listbox[0],'multiselectable')?.value??false,!dropdown)
    const options=nodes.filter(node=>!node.ignored&&node.role?.value==='option'
      &&node.name?.value.startsWith(dropdown?'Language ':'Category '))
    assert.equal(options.length,64)
    assert.deepEqual(options.filter(option=>property(option,'selected')?.value).map(option=>option.name.value),view.selected)
    const native=await evaluateMain(inspectLauncherWindow,[page.url()],'observe-picker-in-current-window')
    assert.deepEqual([native.id,native.pid,native.executable,native.content.width,native.content.height,native.applicationFocusedWindows],
      [windowBefore.id,windowBefore.pid,windowBefore.executable,nativeViewport.width,nativeViewport.height,0])
    assert.equal(native.focused,false)
    const screenPanel={left:native.content.x+panel.left,right:native.content.x+panel.right,
      top:native.content.y+panel.top,bottom:native.content.y+panel.bottom}
    assert.ok(screenPanel.left>=native.workArea.x&&screenPanel.right<=native.workArea.x+native.workArea.width)
    assert.ok(screenPanel.top>=native.workArea.y&&screenPanel.bottom<=native.workArea.y+native.workArea.height)
    await input.press('Escape')
    assert.equal(await input.getAttribute('aria-expanded'),'false')
    assert.equal(await input.getAttribute('aria-activedescendant'),null)
    assert.equal(await input.evaluate(node=>document.activeElement===node),true)
    const closed=(await cdp.send('Accessibility.getFullAXTree')).nodes
    assert.equal(closed.some(node=>!node.ignored&&node.role?.value==='listbox'&&node.name?.value===name),false)
    observations.push({name,alignment,direction,gap,...view,screenPanel,
      chromiumAccessibility:{expanded:true,focused:true,multiselectable:!dropdown,closedWithFocus:true}})
  }

  for(const name of ['Language','Categories']) {
    for(const alignment of ['start','end']) await placement(name,alignment)
  }

  phase('picker-placement-submit')
  const language=combo('Language'),tags=combo('Categories')
  await openAligned(language,'start')
  await language.fill('Language 008')
  await page.getByRole('option',{name:'Language 008',exact:true}).click()
  await openAligned(tags,'start')
  await tags.fill('Category 007')
  await page.getByRole('option',{name:'Category 007',exact:true}).click()
  if(await tags.getAttribute('aria-expanded')==='true') await tags.press('Escape')
  const expected={count:1,language:'008',tags:['001','002','007']}
  await page.getByRole('button',{name:'Submit Picker Values',exact:true}).click()
  await form.getByText(JSON.stringify(expected),{exact:true}).waitFor({state:'visible'})
  assert.deepEqual(activeChildren(),[child])

  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})
  await page.waitForFunction(()=>innerWidth===1512&&innerHeight===949&&devicePixelRatio===2)
  await openAligned(combo('Categories'),'end')
  await shot('packaged-picker-placement.png')
  await combo('Categories').press('Escape')
  await page.keyboard.press('Escape')
  await search.waitFor({state:'visible'})
  await waitFor(activeChildren,children=>children.length===0,15000)
  const windowAfter=await evaluateMain(inspectLauncherWindow,[page.url()],'read-inactive-picker-window-after')
  assert.deepEqual([windowAfter.id,windowAfter.pid,windowAfter.executable,windowAfter.content.width,windowAfter.content.height,windowAfter.applicationFocusedWindows],
    [windowBefore.id,windowBefore.pid,windowBefore.executable,nativeViewport.width,nativeViewport.height,0])
  assert.deepEqual(activeChildren(),[])
  return {nativeViewport,windowBefore,windowAfter,observations,realFormCallback:expected,
    ownedWorker:child,backRetiredWorker:true,capture:{file:'packaged-picker-placement.png',geometryEmulated:true},
    productionPreload:true,physicalKeyboard:false,spokenVoiceOver:false}
}
