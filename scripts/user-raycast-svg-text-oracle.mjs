// Offline first-party SVG reference frames in one hidden, owned Chromium view.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {hash} from 'node:crypto'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolvePlaywrightBinding} from './capture-tocktutor.mjs'
import {spawnOwnedChild,watchTrackedChild,hasOwnedChildRetired} from './trusted-raycast-process.mjs'

const repo=resolve(import.meta.dirname,'..')
const pin=path=>{const b=fs.readFileSync(path);return{path,bytes:b.length,sha256:hash('sha256',b)}}
const rows=()=>execFileSync('/bin/ps',['-ww','-axo','pid=,ppid=,pgid=,lstart=,command='],{encoding:'utf8',timeout:5000,maxBuffer:4*1024**2,env:{LC_ALL:'C',LANG:'C',PATH:'/usr/bin:/bin'}}).split('\n').filter(line=>line.trim()).map(line=>{const m=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u);assert.ok(m,'Process census contained an unparseable row');return {pid:+m[1],parent:+m[2],group:+m[3],birth:m[4],command:m[5]}})
const security=row=>/(?:^|\/|\()SecurityAgent(?:[ )]|$)/u.test(row.command)
const save=(path,value)=>fs.writeFileSync(path,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600,flush:true})
const snapshot=()=>{
  const git=(...args)=>execFileSync('/usr/bin/git',['--no-optional-locks','-c','core.fsmonitor=false',...args],{cwd:repo,encoding:'utf8',timeout:20000,maxBuffer:8*1024**2})
  const pinFile=path=>{const s=fs.lstatSync(path);const b=s.isSymbolicLink()?fs.readlinkSync(path):s.isFile()?fs.readFileSync(path):undefined;return {path,mode:s.mode,type:s.isSymbolicLink()?'link':s.isFile()?'file':'other',sha256:b===undefined?null:hash('sha256',b)}}
  const files=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)])
  return {head:git('rev-parse','HEAD').trim(),status:git('status','--porcelain','--untracked-files=all'),tracked:[...new Set([...git('ls-files','-z').split('\0').filter(Boolean).map(p=>join(repo,p)),fileURLToPath(import.meta.url)])].sort().map(pinFile),outputs:files(join(repo,'dist')).sort().map(pinFile),cacheNames:fs.readdirSync(join(repo,'.cache')).sort()}
}

export function validateOracleOutput(path) {
  assert.equal(typeof path,'string');assert.equal(fs.realpathSync(path),path)
  const s=fs.lstatSync(path);assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o777)===0o700)
  assert.equal(fs.existsSync(join(path,'oracle.json')),false)
  return path
}

export async function runSVGTextOracle(output,playwrightModule,corpus='default') {
  assert.ok(corpus==='default'||corpus==='bidi'||corpus==='color'||corpus==='soft-hyphen','Oracle corpus must be default or bidi or color or soft-hyphen')
  validateOracleOutput(output)
  const binding=resolvePlaywrightBinding(playwrightModule)
  assert.equal(process.platform,'darwin');assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
  assert.equal(process.env.HOME,'/Users/taowang')
  const before=snapshot();save(join(output,'oracle-repository-before.json'),before)
  assert.equal(rows().filter(security).length,0,'Existing SecurityAgent requires examination')
  const root=fs.mkdtempSync('/private/var/tmp/tockteam-svg-oracle.noindex-'),identity=fs.lstatSync(root)
  const guardRuntimeRoot=()=>{
    const current=fs.lstatSync(root)
    assert.ok(current.isDirectory()&&!current.isSymbolicLink()&&current.dev===identity.dev&&current.ino===identity.ino
      &&current.uid===identity.uid&&current.uid===process.getuid()&&current.mode===identity.mode&&(current.mode&0o777)===0o700,'Oracle runtime directory changed')
    assert.equal(fs.realpathSync(root),root,'Oracle runtime directory must be canonical')
  }
  guardRuntimeRoot()
  const userData=join(root,'profile'),entry=join(root,'entry.cjs'),html=join(root,'scene.html')
  let binary,args,proof
  try {
  fs.mkdirSync(userData,{mode:0o700})
  fs.writeFileSync(html,'<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'"><link rel="icon" href="data:,"></head><body data-mode="svg-text-oracle"></body></html>',{flag:'wx',mode:0o600})
  const source=String.raw`const {app,BrowserWindow,nativeTheme}=require('electron');const fs=require('node:fs'),path=require('node:path');
const root=__dirname;app.setName('TockTeam SVG Text Oracle');
if(!app.commandLine.hasSwitch('use-mock-keychain'))throw Error('Mock Keychain is required');
for(const [key,leaf]of [['appData','app-data'],['userData','profile'],['sessionData','session'],['logs','logs'],['crashDumps','crashes']]){const p=path.join(root,leaf);fs.mkdirSync(p,{recursive:true});app.setPath(key,p)}
app.commandLine.appendSwitch('disk-cache-dir',path.join(root,'cache'));
app.disableHardwareAcceleration();const requests=[];app.on('window-all-closed',()=>app.quit());
app.on('before-quit',()=>fs.writeFileSync(path.join(root,'requests.json'),JSON.stringify(requests)));
app.whenReady().then(async()=>{nativeTheme.themeSource='dark';if(app.dock)app.dock.hide();
 const window=new BrowserWindow({show:false,focusable:false,useContentSize:true,width:1512,height:949,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,offscreen:true}});
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}));const session=window.webContents.session;
 session.setPermissionRequestHandler((_w,_p,reply)=>reply(false));session.setPermissionCheckHandler(()=>false);
 session.webRequest.onBeforeRequest((details,reply)=>{const allowed=details.url===require('node:url').pathToFileURL(path.join(root,'scene.html')).href||/^(data:|blob:|about:)/.test(details.url);if(!allowed)requests.push(details.url);reply({cancel:!allowed})});
 await window.loadFile(path.join(root,'scene.html'));
 fs.writeFileSync(path.join(root,'ready.json'),JSON.stringify({visible:window.isVisible(),focused:window.isFocused(),sandbox:window.webContents.getLastWebPreferences().sandbox,home:process.env.HOME}));
}).catch(error=>{console.error(error);app.exit(1)});`
  fs.writeFileSync(entry,source,{flag:'wx',mode:0o600})
  binary=fs.realpathSync(join(repo,'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'))
  args=['--use-mock-keychain','--disable-background-networking','--disable-component-update','--disable-sync','--disable-default-apps','--no-first-run','--force-device-scale-factor=2','--remote-debugging-port=0',`--user-data-dir=${userData}`,entry]
  proof={schema:'tockteam-svg-text-oracle/v1',scope:'Offline first-party Chromium reference; no product/Raycast/native/human acceptance',startedAt:new Date().toISOString(),binary:pin(binary),args,playwright:binding.proof,home:process.env.HOME,observed:[],removed:false,retired:false}
  if(corpus!=='default')proof.corpus=corpus
  } catch(error) {
    guardRuntimeRoot()
    fs.rmSync(root,{recursive:true});save(join(output,'oracle-setup-error.json'),{phase:'before-spawn',error:String(error),root,removed:!fs.existsSync(root),launched:false});throw error
  }
  let child,retire,closed,outcome,stderr='',stdout='',endpoint,browser,page,watch,timer,error,stopping
  const observed=new Map()
  const stop=()=>stopping??=(async()=>{const until=Date.now()+8000;for(;;){try{if(retire)await retire(1000);return}catch(e){if(!(e instanceof AggregateError)||!e.errors.length||!e.errors.every(c=>c.message==='Trusted command descendants did not stop or their ownership is unknown')||Date.now()>=until)throw e;await new Promise(r=>setTimeout(r,200))}}})()
  const sample=()=>{const current=rows();const seen=new Set(current.filter(r=>observed.has(r.pid+':'+r.birth)).map(r=>r.pid));if(child?.pid&&!outcome){const r=current.find(r=>r.pid===child.pid&&r.parent===process.pid&&r.group===child.pid);if(r){observed.set(r.pid+':'+r.birth,r);seen.add(r.pid)}}let changed=true;while(changed){changed=false;for(const r of current)if(seen.has(r.parent)&&!seen.has(r.pid)){observed.set(r.pid+':'+r.birth,r);seen.add(r.pid);changed=true}}const matches=current.filter(security);if(matches.length){proof.securityIncident??={at:new Date().toISOString(),matches,ownedTree:current.filter(r=>seen.has(r.pid))};throw Error('SecurityAgent appeared')}return current}
  try {
    child=spawnOwnedChild(binary,args,{cwd:root,shell:false,detached:true,stdio:['ignore','pipe','pipe'],env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin',TMPDIR:root,TMP:root,TEMP:root,LANG:'en_US.UTF-8',LC_ALL:'en_US.UTF-8'}})
    closed=new Promise((res,rej)=>{child.once('error',rej);child.once('close',(code,signal)=>{outcome={code,signal};res(outcome)})});closed.catch(()=>{})
    const stopAfterError=()=>{void stop().catch(e=>{error??=e})}
    child.stdout.on('data',b=>{if(Buffer.byteLength(stdout)+b.length>1024**2){error??=Error('Oracle stdout exceeded bound');stopAfterError()}else stdout+=b.toString()})
    child.stderr.on('data',b=>{if(Buffer.byteLength(stderr)+b.length>1024**2){error??=Error('Oracle stderr exceeded bound');stopAfterError()}else stderr+=b.toString();endpoint??=stderr.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[a-z0-9-]+)/u)?.[1]})
    retire=watchTrackedChild(child);sample()
    watch=setInterval(()=>{try{sample()}catch(e){error??=e;stopAfterError()}},250)
    const work=(async()=>{
      const until=Date.now()+15000;while(!endpoint||!fs.existsSync(join(root,'ready.json'))){if(error)throw error;if(outcome)throw Error('Oracle exited before ready');if(Date.now()>until)throw Error('Oracle readiness deadline exceeded');await new Promise(r=>setTimeout(r,50))}
      proof.ready=JSON.parse(fs.readFileSync(join(root,'ready.json')));assert.deepEqual(proof.ready,{visible:false,focused:false,sandbox:true,home:process.env.HOME})
      const endpointURL=new URL(endpoint);assert.equal(endpointURL.hostname,'127.0.0.1');assert.ok(+endpointURL.port>0)
      browser=await binding.chromium.connectOverCDP(endpoint,{timeout:10000})
      const pages=browser.contexts().flatMap(c=>c.pages()).filter(p=>p.url()===pathToFileURL(html).href);assert.equal(pages.length,1);page=pages[0]
      const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})
      proof.result=await page.evaluate(async(corpus)=>{
        const frames=[];const xml=body=>'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">'+body+'</svg>'
        const render=async(name,body)=>{const image=new Image();image.src='data:image/svg+xml;base64,'+btoa(Array.from(new TextEncoder().encode(xml(body)),v=>String.fromCharCode(v)).join(''));await image.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=32;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const rgba=Array.from(ctx.getImageData(0,0,32,32).data);frames.push({name,svg:xml(body),rgba});return rgba}
        if(corpus==='soft-hyphen'){
          const fixed=[
            ["plain-ab","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["ab-with-soft-hyphen","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u00adB</text>"],
            ["soft-hyphen-only","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">\u00ad</text>"],
            ["soft-hyphen-leading","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">\u00adAB</text>"],
            ["soft-hyphen-trailing","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB\u00ad</text>"],
            ["soft-hyphen-explicit-x-2-16-24","<text x=\"2 16 24\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u00adB</text>"],
            ["plain-x-2-24","<text x=\"2 24\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["plain-x-2-16","<text x=\"2 16\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["soft-hyphen-explicit-dx-0-4-8","<text x=\"2\" y=\"24\" dx=\"0 4 8\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u00adB</text>"],
            ["plain-dx-0-12","<text x=\"2\" y=\"24\" dx=\"0 12\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["plain-dx-0-8","<text x=\"2\" y=\"24\" dx=\"0 8\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["plain-dx-0-4","<text x=\"2\" y=\"24\" dx=\"0 4\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["soft-hyphen-blue-tspan","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A<tspan fill=\"blue\">\u00ad</tspan>B</text>"],
            ["plain-ab-red-blue-red-spans","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A<tspan fill=\"blue\">B</tspan></text>"],
            ["soft-hyphen-end-anchor-x28","<text x=\"28\" y=\"24\" text-anchor=\"end\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u00adB</text>"],
            ["plain-end-anchor-x28","<text x=\"28\" y=\"24\" text-anchor=\"end\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["leading-soft-hyphen-end-tspan-root-start-x28","<text x=\"28\" y=\"24\" text-anchor=\"start\" font-family=\"monospace\" font-size=\"12\" fill=\"red\"><tspan text-anchor=\"end\">\u00ad</tspan>AB</text>"],
            ["plain-end-control-x28","<text x=\"28\" y=\"24\" text-anchor=\"end\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["plain-start-control-x28","<text x=\"28\" y=\"24\" text-anchor=\"start\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["soft-hyphen-explicit-dy-0-4-8","<text x=\"2\" y=\"12\" dy=\"0 4 8\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u00adB</text>"],
            ["plain-dy-0-12","<text x=\"2\" y=\"12\" dy=\"0 12\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["plain-dy-0-8","<text x=\"2\" y=\"12\" dy=\"0 8\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["plain-dy-0-4","<text x=\"2\" y=\"12\" dy=\"0 4\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text>"],
            ["soft-hyphen-positioned-tspan","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A<tspan x=\"16\">\u00ad</tspan>B</text>"],
            ["plain-positioned-tspan-b","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A<tspan x=\"16\">B</tspan></text>"],
            ["lrm-soft-hyphen-b","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u200e\u00adB</text>"],
            ["lrm-b","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u200eB</text>"],
            ["serif-fi","<text x=\"2\" y=\"24\" font-family=\"serif\" font-size=\"20\" fill=\"red\">fi</text>"],
            ["serif-f-soft-hyphen-i","<text x=\"2\" y=\"24\" font-family=\"serif\" font-size=\"20\" fill=\"red\">f\u00adi</text>"],
            ["soft-hyphen-between-spaces","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A \u00ad B</text>"],
            ["plain-one-space","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A B</text>"],
            ["plain-two-space-width","<text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A \u00a0B</text>"]
          ]
          const pairs=[
            ["plain-ab","ab-with-soft-hyphen"],
            ["plain-ab","soft-hyphen-only"],
            ["plain-ab","soft-hyphen-leading"],
            ["plain-ab","soft-hyphen-trailing"],
            ["soft-hyphen-explicit-x-2-16-24","plain-x-2-24"],
            ["soft-hyphen-explicit-x-2-16-24","plain-x-2-16"],
            ["soft-hyphen-explicit-dx-0-4-8","plain-dx-0-12"],
            ["soft-hyphen-explicit-dx-0-4-8","plain-dx-0-8"],
            ["soft-hyphen-explicit-dx-0-4-8","plain-dx-0-4"],
            ["soft-hyphen-blue-tspan","plain-ab-red-blue-red-spans"],
            ["soft-hyphen-end-anchor-x28","plain-end-anchor-x28"],
            ["leading-soft-hyphen-end-tspan-root-start-x28","plain-end-control-x28"],
            ["leading-soft-hyphen-end-tspan-root-start-x28","plain-start-control-x28"],
            ["soft-hyphen-explicit-dy-0-4-8","plain-dy-0-12"],
            ["soft-hyphen-explicit-dy-0-4-8","plain-dy-0-8"],
            ["soft-hyphen-explicit-dy-0-4-8","plain-dy-0-4"],
            ["soft-hyphen-positioned-tspan","plain-positioned-tspan-b"],
            ["lrm-soft-hyphen-b","lrm-b"],
            ["serif-fi","serif-f-soft-hyphen-i"],
            ["soft-hyphen-blue-tspan","plain-ab"],
            ["soft-hyphen-between-spaces","plain-one-space"],
            ["soft-hyphen-between-spaces","plain-two-space-width"]
          ]
          const measurements=[]
          for(const [name,body] of fixed){
            await render(name,body)
            const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
            svg.setAttribute('width','32');svg.setAttribute('height','32');svg.style.position='absolute';svg.style.left='-1000px';svg.style.top='-1000px';svg.innerHTML=body;document.body.appendChild(svg)
            try{
              const textNodes=Array.from(svg.querySelectorAll('text,tspan')).map((element,nodeIndex)=>{
                const count=element.getNumberOfChars();if(count>32)throw Error('Soft-hyphen DOM character count exceeded bound')
                const characters=Array.from({length:count},(_,index)=>{
                  try{const start=element.getStartPositionOfChar(index),end=element.getEndPositionOfChar(index),box=element.getExtentOfChar(index);return{index,start:{x:start.x,y:start.y},end:{x:end.x,y:end.y},box:{x:box.x,y:box.y,width:box.width,height:box.height}}}
                  catch(error){return{index,exception:{name:error?.name??'Error',message:String(error?.message??error)}}}
                })
                const box=element.getBBox()
                return{nodeIndex,node:element.localName,text:element.textContent,count,advance:element.getComputedTextLength(),box:{x:box.x,y:box.y,width:box.width,height:box.height},characters}
              })
              measurements.push({frame:name,textNodes})
            }finally{svg.remove()}
          }
          return {geometry:[innerWidth,innerHeight,devicePixelRatio],theme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,node:typeof window.require,frames,softHyphenMeasurements:measurements,softHyphenComparisonPairs:pairs.map(([a,b])=>({a,b}))}
        }
        if(corpus==='color'){
          const text=(content,attrs='')=>`<text x="2" y="24" font-family="sans-serif" font-size="20" ${attrs}>${content}</text>`
          const fixed=[
            ['color-red',text('😀','fill="red"')],
            ['color-blue',text('😀','fill="blue"')],
            ['color-none',text('😀','fill="none"')],
            ['color-transparent-fill',text('😀','fill="rgba(255,0,0,0)"')],
            ['color-half-fill-opacity',text('😀','fill="red" fill-opacity=".5"')],
            ['color-half-element-opacity',text('😀','fill="red" opacity=".5"')],
            ['color-stroke-only',text('😀','fill="none" stroke="blue" stroke-width="1"')],
            ['color-fill-and-stroke',text('😀','fill="red" stroke="blue" stroke-width="1"')],
            ['color-gradient-fill','<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="32" y2="0"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs>'+text('😀','fill="url(#g)"')],
            ['color-rectclip-left16','<defs><clipPath id="left"><rect x="0" y="0" width="16" height="32"/></clipPath></defs>'+text('😀','fill="red" clip-path="url(#left)"')],
            ['color-mixed-text','<text x="2" y="24" font-family="sans-serif" font-size="12" fill="red">A<tspan fill="blue">😀</tspan>B</text>'],
            ['color-emoji-clip-path','<defs><clipPath id="emoji">'+text('😀')+'</clipPath></defs><rect x="0" y="0" width="32" height="32" fill="red" clip-path="url(#emoji)"/>'],
          ]
          const pairs=[['color-red','color-blue'],['color-red','color-none'],['color-red','color-transparent-fill'],['color-half-fill-opacity','color-half-element-opacity'],['color-red','color-stroke-only'],['color-red','color-fill-and-stroke'],['color-red','color-gradient-fill'],['color-red','color-rectclip-left16']]
          const measurements=[]
          for(const [name,body] of fixed){
            const rgba=await render(name,body);let alphaPixels=0,nonGrayPixels=0
            for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]>0){alphaPixels++;if(rgba[i]!==rgba[i+1]||rgba[i+1]!==rgba[i+2])nonGrayPixels++}
            const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
            svg.setAttribute('width','32');svg.setAttribute('height','32');svg.style.position='absolute';svg.style.left='-1000px';svg.style.top='-1000px';svg.innerHTML=body;document.body.appendChild(svg)
            const textBBoxes=Array.from(svg.querySelectorAll('text')).map((element,index)=>{try{const b=element.getBBox();return{index,value:{x:b.x,y:b.y,width:b.width,height:b.height}}}catch(error){return{index,exception:{name:error?.name??'Error',message:String(error?.message??error)}}}})
            measurements.push({frame:name,alphaPixels,nonGrayPixels,textBBoxes});svg.remove()
          }
          return {geometry:[innerWidth,innerHeight,devicePixelRatio],theme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,node:typeof window.require,frames,colorMeasurements:measurements,colorComparisonPairs:pairs.map(([a,b])=>({a,b}))}
        }
        if(corpus==='bidi'){
          const mono=(body,attrs='')=>`<text font-family="monospace" font-size="12" ${attrs}>${body}</text>`
          const fixed=[
            ['lrm-positioned',mono('\u200eAB','x="2 16" y="24 24"')],
            ['lrm-separated','<text x="2" y="24" font-family="monospace" font-size="12">A</text><text x="16" y="24" font-family="monospace" font-size="12">B</text>'],
            ['isolated-hebrew-inline',mono('A<tspan fill="blue">\u2067אב\u2069</tspan>B','x="2" y="24" fill="red"')],
            ['mixed-hebrew-plain',mono('A<tspan fill="blue">אב</tspan>B','x="2" y="24" fill="red"')],
            ['isolated-positioned',mono('A\u2067<tspan fill="blue">א</tspan>\u2069B','x="2 16 24" y="24 24 24" fill="red"')],
            ['isolated-positioned-separated','<text x="2" y="24" font-family="monospace" font-size="12" fill="red">A</text><text x="16" y="24" font-family="monospace" font-size="12" fill="blue">א</text><text x="24" y="24" font-family="monospace" font-size="12" fill="red">B</text>'],
            ['rli-positioned',mono('\u2067AאB','x="2 16" y="24 24"')],
            ['rli-positioned-separated','<text x="2" y="24" font-family="monospace" font-size="12">A</text><text x="16" y="24" font-family="monospace" font-size="12">\u2067אB</text>'],
            ['rli-positioned-independent','<text x="2" y="24" font-family="monospace" font-size="12">A</text><text x="16" y="24" font-family="monospace" font-size="12">אB\u2069</text>'],
            ['fsi-positioned',mono('\u2068אA)\u2069','x="2 16" y="24 24"')],
            ['fsi-positioned-first-hebrew-rli-tail','<text x="2" y="24" font-family="monospace" font-size="12">א</text><text x="16" y="24" font-family="monospace" font-size="12">\u2067A)\u2069</text>'],
            ['fsi-positioned-first-hebrew-fsi-tail','<text x="2" y="24" font-family="monospace" font-size="12">א</text><text x="16" y="24" font-family="monospace" font-size="12">\u2068A)\u2069</text>'],
            ['lrm-first-span-end-anchor','<text x="24" y="24" font-family="monospace" font-size="12">\u200e<tspan text-anchor="end">A</tspan>B</text>'],
            ['lrm-end-anchor-reference','<text x="24" y="24" font-family="monospace" font-size="12" text-anchor="end">AB</text>'],
          ]
          const pairs=[['lrm-positioned','lrm-separated'],['isolated-hebrew-inline','mixed-hebrew-plain'],['isolated-positioned','isolated-positioned-separated'],['rli-positioned','rli-positioned-separated'],['rli-positioned','rli-positioned-independent'],['fsi-positioned','fsi-positioned-first-hebrew-rli-tail'],['fsi-positioned','fsi-positioned-first-hebrew-fsi-tail'],['lrm-first-span-end-anchor','lrm-end-anchor-reference']]
          const measurements=[]
          const read=fn=>{try{return {value:fn()}}catch(error){return {exception:{name:error?.name??'Error',message:String(error?.message??error)}}}}
          for(const [name,body] of fixed){
            await render(name,body)
            const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
            svg.setAttribute('width','32');svg.setAttribute('height','32');svg.style.position='absolute';svg.style.left='-1000px';svg.style.top='-1000px';svg.innerHTML=body
            document.body.appendChild(svg)
            try{for(const [textIndex,textNode] of Array.from(svg.querySelectorAll('text')).entries()){
              const count=read(()=>textNode.getNumberOfChars()),bbox=read(()=>{const b=textNode.getBBox();return{x:b.x,y:b.y,width:b.width,height:b.height}})
              const n=Number.isInteger(count.value)&&count.value>=0&&count.value<=64?count.value:0,positions=[]
              for(let index=0;index<n;index++)positions.push({index,start:read(()=>{const p=textNode.getStartPositionOfChar(index);return{x:p.x,y:p.y}}),end:read(()=>{const p=textNode.getEndPositionOfChar(index);return{x:p.x,y:p.y}})})
              measurements.push({frame:name,textIndex,getNumberOfChars:count,positions,bbox})}
            }catch(error){measurements.push({frame:name,measurementError:{name:error?.name??'Error',message:String(error?.message??error)}})}
            finally{svg.remove()}
          }
          return {geometry:[innerWidth,innerHeight,devicePixelRatio],theme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,node:typeof window.require,frames,bidiMeasurements:measurements,bidiComparisonPairs:pairs.map(([a,b])=>({a,b}))}
        }
        if(corpus!=='default')throw Error('Unknown oracle corpus')
        const text=(letter,x,paint='fill="red"')=>'<text x="'+x+'" y="24" font-family="monospace" font-size="16" '+paint+'>'+letter+'</text>'
        await render('span-opacity','<text font-family="monospace" font-size="16"><tspan opacity=".5"><tspan x="2" y="24" fill="red">A</tspan><tspan x="5" y="24" fill="blue">B</tspan></tspan></text>')
        await render('group-opacity','<g opacity=".5">'+text('A',2)+text('B',5,'fill="blue"')+'</g>')
        await render('glyph-opacity',text('A',2,'fill="red" opacity=".5"')+text('B',5,'fill="blue" opacity=".5"'))
        const clip='<defs><clipPath id="c"><rect x="16" width="4" height="32"/></clipPath></defs>'
        await render('span-clip',clip+'<text x="2" y="24" font-family="monospace" font-size="16" fill="red">A<tspan x="16" fill="blue" clip-path="url(#c)">B</tspan></text>')
        await render('group-clip',clip+text('A',2)+'<g clip-path="url(#c)">'+text('B',16,'fill="blue"')+'</g>')
        await render('no-clip',text('A',2)+text('B',16,'fill="blue"'))
        const mask='<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><rect x="16" width="4" height="32" fill="white"/></mask></defs>'
        await render('span-mask',mask+'<text x="2" y="24" font-family="monospace" font-size="16" fill="red">A<tspan x="16" fill="blue" mask="url(#m)">B</tspan></text>')
        await render('group-mask',mask+text('A',2)+'<g mask="url(#m)">'+text('B',16,'fill="blue"')+'</g>')
        const ctx=document.createElement('canvas').getContext('2d');ctx.font='16px monospace';const advance=ctx.measureText('A').width
        await render('crossing-effects','<text x="6" y="24" font-family="monospace" font-size="16" letter-spacing="-'+advance+'" fill="red" stroke="cyan" stroke-width="2">A<tspan fill="blue" stroke="black" opacity=".5">B</tspan>C</text>')
        await render('atomic-reference',text('A',6,'fill="red" stroke="cyan" stroke-width="2"')+'<g opacity=".5">'+text('B',6,'fill="blue" stroke="black" stroke-width="2"')+'</g>'+text('C',6,'fill="red" stroke="cyan" stroke-width="2"'))
        await render('span-translate-4-2','<text font-family="monospace" font-size="16"><tspan x="2" y="24" fill="red">A</tspan><tspan x="8" y="22" fill="blue" transform="translate(4 2)">B</tspan></text>')
        await render('span-translate-plain','<text font-family="monospace" font-size="16"><tspan x="2" y="24" fill="red">A</tspan><tspan x="8" y="22" fill="blue">B</tspan></text>')
        await render('group-translate-4-2','<text x="2" y="24" font-family="monospace" font-size="16" fill="red">A</text><g transform="translate(4 2)"><text x="8" y="22" font-family="monospace" font-size="16" fill="blue">B</text></g>')
        await render('nested-span-transforms','<text font-family="monospace" font-size="16"><tspan x="2" y="24" fill="red" transform="translate(4 2)">A<tspan x="8" y="22" fill="blue" transform="translate(2 1)">B</tspan></tspan></text>')
        await render('nested-span-plain','<text font-family="monospace" font-size="16"><tspan x="2" y="24" fill="red">A<tspan x="8" y="22" fill="blue">B</tspan></tspan></text>')
        await render('nested-group-transforms','<g transform="translate(4 2)"><text x="2" y="24" font-family="monospace" font-size="16" fill="red">A</text><g transform="translate(2 1)"><text x="8" y="22" font-family="monospace" font-size="16" fill="blue">B</text></g></g>')
        await render('span-singular-scale-zero','<text font-family="monospace" font-size="16"><tspan x="2" y="24" fill="red">A</tspan><tspan x="8" y="24" fill="blue" transform="scale(0)">B</tspan></text>')
        await render('span-singular-plain','<text font-family="monospace" font-size="16"><tspan x="2" y="24" fill="red">A</tspan><tspan x="8" y="24" fill="blue">B</tspan></text>')
        await render('span-singular-scale-zero-omitted','<text font-family="monospace" font-size="16"><tspan x="2" y="24" fill="red">A</tspan></text>')
        await render('later-anchor-inline','<text x="2" y="24" font-family="monospace" font-size="16">A<tspan text-anchor="end">B</tspan></text>')
        await render('anchor-plain-start','<text x="2" y="24" font-family="monospace" font-size="16">AB</text>')
        await render('first-span-anchor','<text x="24" y="24" font-family="monospace" font-size="16"><tspan text-anchor="end">A</tspan>B</text>')
        await render('anchor-plain-end','<text x="24" y="24" text-anchor="end" font-family="monospace" font-size="16">AB</text>')
        await render('positioned-span-anchor','<text x="2" y="24" font-family="monospace" font-size="16">A<tspan x="24" text-anchor="end">B</tspan></text>')
        await render('separate-positioned-anchors','<text x="2" y="24" font-family="monospace" font-size="16">A</text><text x="24" y="24" text-anchor="end" font-family="monospace" font-size="16">B</text>')
        const baselineValues=['auto','alphabetic','middle','central','ideographic','hanging','mathematical','text-before-edge','text-after-edge','use-script','no-change','reset-size']
        const baselineMeasurements=[]
        for(const value of baselineValues){
          await render('dominant-root-'+value,'<text x="2" y="16" font-family="monospace" font-size="12" dominant-baseline="'+value+'">A</text>')
          await render('dominant-span-'+value,'<text x="2" y="16" font-family="monospace" font-size="12" dominant-baseline="auto"><tspan dominant-baseline="'+value+'">A</tspan></text>')
          for(const mode of ['root','span']){
            const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
            svg.setAttribute('width','32');svg.setAttribute('height','32');svg.style.position='absolute';svg.style.left='-1000px';svg.style.top='-1000px'
            const textNode=document.createElementNS(ns,'text');textNode.setAttribute('x','2');textNode.setAttribute('y','16');textNode.setAttribute('font-family','monospace');textNode.setAttribute('font-size','12')
            let target=textNode
            if(mode==='root'){textNode.setAttribute('dominant-baseline',value);textNode.textContent='A'}
            else{textNode.setAttribute('dominant-baseline','auto');const span=document.createElementNS(ns,'tspan');span.setAttribute('dominant-baseline',value);span.textContent='A';textNode.appendChild(span);target=span}
            svg.appendChild(textNode);document.body.appendChild(svg)
            try{const rect=element=>{const box=element.getBBox();return{x:box.x,y:box.y,width:box.width,height:box.height}};baselineMeasurements.push({frame:'dominant-'+mode+'-'+value,mode,value,textBox:rect(textNode),targetBox:rect(target),computedDominantBaseline:{text:getComputedStyle(textNode).dominantBaseline,target:getComputedStyle(target).dominantBaseline}})}
            finally{svg.remove()}
          }
        }
        const childBaselineCases=[['font18-child-attribute-absent',null],['font18-child-auto','auto'],['font18-child-alphabetic','alphabetic'],['font18-child-middle','middle'],['font18-child-central','central'],['font18-child-use-script','use-script'],['font18-child-no-change','no-change'],['font18-child-reset-size','reset-size']]
        const referenceBaselineCases=[['font18-reference-auto','auto'],['font18-reference-middle','middle'],['font18-reference-central','central']]
        const fontBaselineMeasurements=[]
        for(const [frame,value] of childBaselineCases){const childStyle='font-size="18"'+(value===null?'':' dominant-baseline="'+value+'"');await render(frame,'<text x="2" y="16" font-family="monospace" font-size="12" dominant-baseline="middle"><tspan '+childStyle+'>A</tspan></text>')}
        for(const [frame,value] of referenceBaselineCases)await render(frame,'<text x="2" y="16" font-family="monospace" font-size="18" dominant-baseline="'+value+'">A</text>')
        const measureFontBaseline=(frame,mode,value)=>{
          const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
          svg.setAttribute('width','32');svg.setAttribute('height','32');svg.style.position='absolute';svg.style.left='-1000px';svg.style.top='-1000px'
          const textNode=document.createElementNS(ns,'text');textNode.setAttribute('x','2');textNode.setAttribute('y','16');textNode.setAttribute('font-family','monospace')
          let target=textNode
          if(mode==='child'){
            textNode.setAttribute('font-size','12');textNode.setAttribute('dominant-baseline','middle')
            const span=document.createElementNS(ns,'tspan');span.setAttribute('font-size','18');if(value!==null)span.setAttribute('dominant-baseline',value);span.textContent='A';textNode.appendChild(span);target=span
          }else{textNode.setAttribute('font-size','18');textNode.setAttribute('dominant-baseline',value);textNode.textContent='A'}
          svg.appendChild(textNode);document.body.appendChild(svg)
          try{const rect=element=>{const box=element.getBBox();return{x:box.x,y:box.y,width:box.width,height:box.height}};fontBaselineMeasurements.push({frame,mode,value,textBox:rect(textNode),targetBox:rect(target),computedDominantBaseline:{text:getComputedStyle(textNode).dominantBaseline,target:getComputedStyle(target).dominantBaseline}})}
          finally{svg.remove()}
        }
        for(const [frame,value] of childBaselineCases)measureFontBaseline(frame,'child',value)
        for(const [frame,value] of referenceBaselineCases)measureFontBaseline(frame,'reference',value)
        const nonLatinBaselineMeasurements=[]
        const nonLatinScripts=[['han','漢'],['devanagari','क'],['tibetan','ཀ'],['greek','Ω']]
        const measureNonLatin=(frame,character,kind,value)=>{
          const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
          svg.setAttribute('width','32');svg.setAttribute('height','32');svg.style.position='absolute';svg.style.left='-1000px';svg.style.top='-1000px'
          const textNode=document.createElementNS(ns,'text');textNode.setAttribute('x','2');textNode.setAttribute('y','20');textNode.setAttribute('font-family','sans-serif');textNode.setAttribute('font-size','16')
          let target=textNode
          if(kind==='child'){
            textNode.setAttribute('dominant-baseline','middle')
            const span=document.createElementNS(ns,'tspan');span.setAttribute('dominant-baseline',value);span.textContent=character;textNode.appendChild(span);target=span
          }else{textNode.setAttribute('dominant-baseline',value);textNode.textContent=character}
          svg.appendChild(textNode);document.body.appendChild(svg)
          try{const rect=element=>{const box=element.getBBox();return{x:box.x,y:box.y,width:box.width,height:box.height}};nonLatinBaselineMeasurements.push({frame,character,kind,value,textBox:rect(textNode),targetBox:rect(target),computedDominantBaseline:{text:getComputedStyle(textNode).dominantBaseline,target:getComputedStyle(target).dominantBaseline}})}
          finally{svg.remove()}
        }
        const nonLatinBaselineComparisonPairs=[]
        for(const [script,character] of nonLatinScripts){
          const named=mode=>`nonlatin-${script}-${mode}`
          const root=(mode)=>`<text x="2" y="20" font-family="sans-serif" font-size="16" dominant-baseline="${mode}">${character}</text>`
          const child=(mode)=>`<text x="2" y="20" font-family="sans-serif" font-size="16" dominant-baseline="middle"><tspan dominant-baseline="${mode}">${character}</tspan></text>`
          for(const mode of ['use-script','alphabetic','ideographic','hanging']){
            const frame=named(`root-${mode}`);await render(frame,root(mode));measureNonLatin(frame,character,'root',mode)
          }
          for(const mode of ['use-script','alphabetic']){
            const frame=named(`child-${mode}`);await render(frame,child(mode));measureNonLatin(frame,character,'child',mode)
          }
          for(const mode of ['alphabetic','ideographic','hanging'])nonLatinBaselineComparisonPairs.push({script,a:named('root-use-script'),b:named(`root-${mode}`)})
          nonLatinBaselineComparisonPairs.push({script,a:named('child-use-script'),b:named('child-alphabetic')})
          nonLatinBaselineComparisonPairs.push({script,a:named('child-use-script'),b:named('root-use-script')})
        }
        return {geometry:[innerWidth,innerHeight,devicePixelRatio],theme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,node:typeof window.require,advance,frames,baselineMeasurements,fontBaselineMeasurements,nonLatinBaselineMeasurements,nonLatinBaselineComparisonPairs}
      },corpus)
      assert.deepEqual(proof.result.geometry,[1512,949,2]);assert.equal(proof.result.theme,'dark');assert.equal(proof.result.skin,null);assert.equal(proof.result.node,'undefined')
      for(const frame of proof.result.frames){assert.equal(frame.rgba.length,4096);if(corpus!=='color'&&!(corpus==='soft-hyphen'&&frame.name==='soft-hyphen-only'))assert.ok(frame.rgba.some((v,i)=>i%4===3&&v>0))}
      const compare=(a,b)=>{const x=proof.result.frames.find(f=>f.name===a).rgba,y=proof.result.frames.find(f=>f.name===b).rgba;return{a,b,differingBytes:x.reduce((n,v,i)=>n+(v!==y[i]),0),maximumDifference:Math.max(...x.map((v,i)=>Math.abs(v-y[i])))}}
      if(corpus==='color'){
        assert.equal(proof.result.frames.length,12)
        proof.colorMeasurements=proof.result.colorMeasurements
        proof.comparisons=proof.result.colorComparisonPairs.map(({a,b})=>compare(a,b))
      }else if(corpus==='soft-hyphen'){
        assert.equal(proof.result.frames.length,32)
        proof.softHyphenMeasurements=proof.result.softHyphenMeasurements
        proof.comparisons=proof.result.softHyphenComparisonPairs.map(({a,b})=>compare(a,b))
      }else if(corpus==='bidi'){
        assert.equal(proof.result.frames.length,14)
        proof.bidiMeasurements=proof.result.bidiMeasurements
        proof.comparisons=proof.result.bidiComparisonPairs.map(({a,b})=>compare(a,b))
      }else{
        const baselineComparisons=[];for(const row of proof.result.baselineMeasurements)baselineComparisons.push(compare(row.frame,row.mode==='root'?'dominant-root-auto':'dominant-span-auto'))
        proof.comparisons=[compare('span-opacity','group-opacity'),compare('span-opacity','glyph-opacity'),compare('span-clip','group-clip'),compare('span-clip','no-clip'),compare('span-mask','group-mask'),compare('crossing-effects','atomic-reference'),compare('span-translate-4-2','span-translate-plain'),compare('span-translate-4-2','group-translate-4-2'),compare('nested-span-transforms','nested-span-plain'),compare('nested-span-transforms','nested-group-transforms'),compare('span-singular-scale-zero','span-singular-plain'),compare('span-singular-scale-zero','span-singular-scale-zero-omitted'),compare('later-anchor-inline','anchor-plain-start'),compare('first-span-anchor','anchor-plain-end'),compare('positioned-span-anchor','separate-positioned-anchors'),...baselineComparisons]
        const fontBaselineComparisons=[];for(const child of proof.result.fontBaselineMeasurements.filter(row=>row.mode==='child'))for(const reference of proof.result.fontBaselineMeasurements.filter(row=>row.mode==='reference'))fontBaselineComparisons.push(compare(child.frame,reference.frame))
        proof.comparisons.push(...fontBaselineComparisons)
        proof.nonLatinBaselineComparisons=proof.result.nonLatinBaselineComparisonPairs.map(({script,a,b})=>({script,comparison:compare(a,b)}))
        proof.comparisons.push(...proof.nonLatinBaselineComparisons.map(row=>row.comparison))
      }
      await cdp.detach();await page.close();await closed;assert.deepEqual(outcome,{code:0,signal:null})
    })()
    await Promise.race([work,new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error('Oracle work deadline exceeded')),45000)})])
  } catch(e){error??=e} finally {
    clearTimeout(timer)
    try {
    await browser?.close().catch(()=>{})
    try{await stop()}catch(e){error??=e}
    proof.outcome=outcome??null;proof.retired=!!child&&hasOwnedChildRetired(child,{group:true});proof.observed=[...observed.values()]
    try {const current=rows();proof.remaining=current.filter(r=>observed.has(r.pid+':'+r.birth));proof.markers=current.filter(r=>r.command.includes(root)&&!observed.has(r.pid+':'+r.birth));proof.securityAgent=current.filter(security);proof.censusComplete=true}
    catch(e){error??=e;proof.censusComplete=false;proof.censusError=String(e)}
    proof.requests=fs.existsSync(join(root,'requests.json'))?JSON.parse(fs.readFileSync(join(root,'requests.json'))):null
    proof.diagnostics={stdout,stderr};proof.source=pin(fileURLToPath(import.meta.url));proof.finishedAt=new Date().toISOString();proof.error=error?String(error):null
    try{if(proof.retired&&proof.censusComplete&&!proof.remaining.length&&!proof.markers.length&&!proof.securityAgent.length&&!proof.securityIncident){guardRuntimeRoot();fs.rmSync(root,{recursive:true});proof.removed=!fs.existsSync(root)}}catch(e){error??=e;proof.cleanupError=String(e)}
    try{const after=snapshot();save(join(output,'oracle-repository-after.json'),after);proof.repositoryUnchanged=JSON.stringify(after)===JSON.stringify(before)}catch(e){error??=e;proof.repositoryUnchanged=false;proof.repositoryError=String(e)}
    try{sample()}catch(e){error??=e}
    proof.error=error?String(error):null
    save(join(output,'oracle.json'),proof)
    } finally {clearInterval(watch)}
  }
  assert.equal(proof.error,null,proof.error??'');assert.ok(proof.retired&&proof.removed&&proof.repositoryUnchanged);assert.deepEqual(proof.requests,[])
  return proof
}
if(process.argv[1]===fileURLToPath(import.meta.url))runSVGTextOracle(process.argv[2],process.argv[3],process.argv[4]??'default').then(p=>console.log(JSON.stringify({scope:p.scope,comparisons:p.comparisons,bidiMeasurements:p.bidiMeasurements,colorMeasurements:p.colorMeasurements,retired:p.retired,removed:p.removed}))).catch(e=>{console.error(e.stack??String(e));process.exitCode=1})
