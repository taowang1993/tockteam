import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { Socket } from 'node:net'
import { test } from 'node:test'
import { listenNetworkServer, nodeNetworkFixture, until, type NodeNetworkFixture } from './fixtures/user-raycast-node-network.ts'

// A small independent RFC6455 peer: no WebSocket dependency or production transport shim.
function frame(opcode:number,bytes:Buffer,fin=true):Buffer {
  assert.ok(bytes.length<=65535)
  const header=Buffer.alloc(bytes.length<126?2:4);header[0]=(fin?128:0)|opcode
  if(bytes.length<126)header[1]=bytes.length;else{header[1]=126;header.writeUInt16BE(bytes.length,2)}
  return Buffer.concat([header,bytes])
}
async function websocketPeer(f:NodeNetworkFixture){
  const stats={upgrades:0,rejections:0,binary:[] as Buffer[],maskedFrames:0,fragmentWrites:0,closeCode:0,closeReason:'',heldEnded:0,heldClosed:0,timeouts:0,errors:[] as string[]}
  const server=createServer({maxHeaderSize:8192},(_request,response)=>response.writeHead(404).end())
  server.on('upgrade',(request,socket,head)=>{
    assert.ok(socket instanceof Socket)
    socket.on('error',()=>{})
    socket.setTimeout(10_000,()=>{stats.timeouts++;socket.destroy()})
    if(request.url==='/reject'){stats.rejections++;socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');return}
    const key=request.headers['sec-websocket-key']
    if(typeof key!=='string'||Buffer.from(key,'base64').length!==16||request.headers['sec-websocket-version']!=='13'){stats.errors.push('Invalid fixture handshake');socket.destroy();return}
    const accept=createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n')
    stats.upgrades++
    if(request.url==='/hold'){
      socket.once('end',()=>{stats.heldEnded++;socket.end()})
      socket.once('close',()=>stats.heldClosed++)
    }
    let pending=Buffer.alloc(0)
    const receive=(chunk:Buffer)=>{
      try{
        pending=Buffer.concat([pending,chunk]);assert.ok(pending.length<=131072)
        while(pending.length>=2){
          const opcode=pending[0]!&15,short=pending[1]!&127
          assert.equal(pending[0]!&112,0);assert.equal(pending[0]!&128,128);assert.equal(pending[1]!&128,128)
          assert.notEqual(short,127,'The bounded fixture does not accept a 64-bit payload length')
          const offset=short===126?4:2
          if(pending.length<offset+4)return
          const length=short===126?pending.readUInt16BE(2):short
          assert.ok(length<=32768)
          if(pending.length<offset+4+length)return
          const mask=pending.subarray(offset,offset+4),bytes=Buffer.from(pending.subarray(offset+4,offset+4+length))
          for(let index=0;index<bytes.length;index++)bytes[index]=bytes[index]!^mask[index%4]!
          pending=pending.subarray(offset+4+length);stats.maskedFrames++
          if(opcode===2){
            stats.binary.push(bytes);assert.equal(stats.binary.length,1)
            socket.write(frame(2,bytes.subarray(0,3),false));stats.fragmentWrites++
            setImmediate(()=>{if(!socket.destroyed){socket.write(frame(0,bytes.subarray(3)));stats.fragmentWrites++}})
          }else if(opcode===8){
            assert.ok(bytes.length>=2&&bytes.length<=125);stats.closeCode=bytes.readUInt16BE(0);stats.closeReason=bytes.subarray(2).toString()
            socket.end(frame(8,bytes))
          }else assert.fail('Unexpected fixture WebSocket opcode '+opcode)
        }
      }catch(error){stats.errors.push((error as Error).message);socket.destroy()}
    }
    socket.on('data',receive);if(head.length)receive(head)
  })
  const port=await listenNetworkServer(f,server)
  return {stats,url:'ws://127.0.0.1:'+port}
}

test('a selected command exchanges masked binary WebSocket frames, reassembles fragments and observes close and refusal', {timeout:25_000}, async t=>{
  const f=nodeNetworkFixture(t,'websocket'),peer=await websocketPeer(f)
  const payload=Buffer.alloc(32768)
  for(let index=0;index<payload.length;index++)payload[index]=(index*19+13)%256
  const code=`
    const fs=require('node:fs'),path=require('node:path'),api=require('@raycast/api');
    exports.default=async()=>{
      const payload=fs.readFileSync(path.join(api.environment.assetsPath,'payload.bin'));
      const good=await new Promise((resolve,reject)=>{
        const ws=new WebSocket(${JSON.stringify(peer.url)}+'/echo');ws.binaryType='arraybuffer';let result;
        ws.addEventListener('error',()=>reject(Error('Unexpected fixture WebSocket error')));
        ws.addEventListener('open',()=>ws.send(payload));
        ws.addEventListener('message',event=>{if(!(event.data instanceof ArrayBuffer))return reject(Error('Expected binary ArrayBuffer'));const bytes=Buffer.from(event.data);if(!bytes.equals(payload))return reject(Error('WebSocket binary bytes changed'));result={bytes:bytes.length,digest:require('node:crypto').createHash('sha256').update(bytes).digest('hex')};ws.close(1000,'fixture-finished')});
        ws.addEventListener('close',event=>resolve({...result,code:event.code,reason:event.reason,wasClean:event.wasClean,state:ws.readyState}));
      });
      const bad=await new Promise(resolve=>{const ws=new WebSocket(${JSON.stringify(peer.url)}+'/reject');let errorSeen=false;ws.addEventListener('error',()=>{errorSeen=true});ws.addEventListener('close',event=>resolve({errorSeen,code:event.code,wasClean:event.wasClean,state:ws.readyState}))});
      fs.writeFileSync(${JSON.stringify(f.marker)},JSON.stringify({pid:process.pid,good,bad}));
    };
  `
  await f.start(code,{'payload.bin':payload});await f.outcome()
  const result=await f.result<{pid:number;good:{bytes:number;digest:string;code:number;reason:string;wasClean:boolean;state:number};bad:{errorSeen:boolean;code:number;wasClean:boolean;state:number}}>()
  assert.deepEqual(result.good,{bytes:payload.length,digest:createHash('sha256').update(payload).digest('hex'),code:1000,reason:'fixture-finished',wasClean:true,state:3})
  assert.deepEqual(result.bad,{errorSeen:true,code:1006,wasClean:false,state:3})
  assert.deepEqual(peer.stats.binary,[payload]);assert.equal(peer.stats.maskedFrames,2);assert.equal(peer.stats.fragmentWrites,2)
  assert.equal(peer.stats.closeCode,1000);assert.equal(peer.stats.closeReason,'fixture-finished');assert.equal(peer.stats.rejections,1);assert.deepEqual(peer.stats.errors,[])
  await f.close();t.diagnostic(JSON.stringify(result))
})

test('retiring a selected view command closes its active WebSocket peer', {timeout:25_000}, async t=>{
  const f=nodeNetworkFixture(t,'websocket-retirement','view'),peer=await websocketPeer(f)
  await f.start(`
    const React=require('react'),api=require('@raycast/api'),fs=require('node:fs');
    exports.default=()=>{React.useEffect(()=>{const ws=new WebSocket(${JSON.stringify(peer.url)}+'/hold');ws.addEventListener('error',()=>{});ws.addEventListener('open',()=>fs.writeFileSync(${JSON.stringify(f.marker)},JSON.stringify({pid:process.pid,state:ws.readyState})));return()=>ws.close()},[]);return React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Owned WebSocket Fixture'}))};
  `)
  const result=await f.result<{pid:number;state:number}>();assert.equal(result.state,1);assert.equal(peer.stats.upgrades,1)
  assert.ok(f.messages.some(message=>message.type==='ready'));assert.equal(peer.stats.heldClosed,0)
  await f.close();await until(()=>peer.stats.heldClosed===1?true:undefined,'owned WebSocket peer closure')
  assert.equal(peer.stats.heldEnded,1);assert.equal(peer.stats.timeouts,0)
  assert.deepEqual(peer.stats.errors,[]);assert.deepEqual(f.errors,[])
})
