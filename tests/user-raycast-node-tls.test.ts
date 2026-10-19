import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createServer as createHttpsServer } from 'node:https'
import { createServer as createTlsServer } from 'node:tls'
import { test } from 'node:test'
import { listenNetworkServer, networkCertificate, nodeNetworkFixture, until } from './fixtures/user-raycast-node-network.ts'

test('a selected Node command verifies TLS trust and hostname, streams HTTPS bytes and cancels a held response', {timeout:30_000}, async t=>{
  const f=nodeNetworkFixture(t,'tls'),certificate=await networkCertificate(t,f)
  const payload=Buffer.alloc(2*1024*1024)
  for(let index=0;index<payload.length;index++)payload[index]=(index*31+(index>>>8))%256
  const digest=createHash('sha256').update(payload).digest('hex')
  let tlsReceived=Buffer.alloc(0),tlsCloses=0,heldCloses=0,streamBackpressure=0
  const failures:string[]=[]
  const tls=createTlsServer(certificate,socket=>{
    socket.on('error',()=>{});socket.once('close',()=>tlsCloses++)
    socket.on('data',bytes=>{tlsReceived=Buffer.concat([tlsReceived,bytes]);if(tlsReceived.length>64)socket.destroy();else socket.end(bytes)})
  })
  tls.on('tlsClientError',()=>{})
  const tlsPort=await listenNetworkServer(f,tls)
  const https=createHttpsServer(certificate,(request,response)=>{
    if(request.url==='/held'){
      response.on('close',()=>{if(!response.writableEnded)heldCloses++})
      response.writeHead(200,{'content-type':'application/octet-stream'});response.flushHeaders();return
    }
    if(request.url!=='/stream'){response.writeHead(404).end();return}
    void(async()=>{
      response.writeHead(200,{'content-type':'application/octet-stream'})
      for(let offset=0;offset<payload.length;offset+=65536){
        if(!response.write(payload.subarray(offset,offset+65536))){streamBackpressure++;await once(response,'drain')}
      }
      response.end()
    })().catch(error=>{failures.push(error.message);response.destroy()})
  })
  https.on('tlsClientError',()=>{})
  const httpsPort=await listenNetworkServer(f,https)
  const code=`
    const fs=require('node:fs'),path=require('node:path'),tls=require('node:tls'),https=require('node:https'),crypto=require('node:crypto'),api=require('@raycast/api');
    const {once}=require('node:events');const ca=fs.readFileSync(path.join(api.environment.assetsPath,'ca.pem'));
    const request=(options)=>new Promise((resolve,reject)=>{const socket=tls.connect({host:'127.0.0.1',port:${tlsPort},...options});socket.once('error',reject);socket.once('secureConnect',()=>{if(!socket.authorized)return reject(Error('TLS was not authorized'));let bytes=Buffer.alloc(0);socket.on('data',part=>bytes=Buffer.concat([bytes,part]));socket.once('end',()=>resolve({bytes:bytes.toString('hex'),authorized:socket.authorized,protocol:socket.getProtocol()}));socket.end(Buffer.from([0,255,1,128,13,10,42]));});});
    exports.default=async()=>{
      const good=await request({ca,servername:'localhost'});
      let untrusted='',hostname='';
      try{await request({servername:'localhost'})}catch(error){untrusted=error.code||''}
      try{await request({ca,servername:'wrong.fixture.invalid'})}catch(error){hostname=error.code||''}
      const streamed=await new Promise((resolve,reject)=>{const request=https.get({host:'127.0.0.1',port:${httpsPort},path:'/stream',ca,agent:false},response=>{let size=0;const hash=crypto.createHash('sha256');response.on('data',chunk=>{size+=chunk.length;if(size>2097152){response.destroy(Error('Fixture response exceeded bound'));return}hash.update(chunk)});response.once('error',reject);response.once('end',()=>resolve({size,digest:hash.digest('hex'),authorized:response.socket.authorized}));});request.once('error',reject)});
      const abort=new AbortController();let abortName='';
      try{await new Promise((resolve,reject)=>{const request=https.get({host:'127.0.0.1',port:${httpsPort},path:'/held',ca,agent:false,signal:abort.signal},response=>{response.on('error',()=>{});abort.abort()});request.once('error',reject);request.once('close',()=>resolve())})}catch(error){abortName=error.name||''}
      fs.writeFileSync(${JSON.stringify(f.marker)},JSON.stringify({pid:process.pid,good,untrusted,hostname,streamed,abortName,insecureEnvironment:process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0'}));
    };
  `
  await f.start(code,{'ca.pem':certificate.cert})
  await f.outcome()
  const result=await f.result<{pid:number;good:{bytes:string;authorized:boolean;protocol:string};untrusted:string;hostname:string;streamed:{size:number;digest:string;authorized:boolean};abortName:string;insecureEnvironment:boolean}>()
  assert.equal(result.good.bytes,'00ff01800d0a2a');assert.equal(result.good.authorized,true);assert.match(result.good.protocol,/^TLSv1\.[23]$/)
  assert.equal(result.untrusted,'DEPTH_ZERO_SELF_SIGNED_CERT');assert.equal(result.hostname,'ERR_TLS_CERT_ALTNAME_INVALID')
  assert.deepEqual(result.streamed,{size:payload.length,digest,authorized:true});assert.equal(result.abortName,'AbortError');assert.equal(result.insecureEnvironment,false)
  assert.equal(tlsReceived.toString('hex'),'00ff01800d0a2a');assert.ok(streamBackpressure>0)
  await until(()=>heldCloses===1&&tlsCloses>=1?true:undefined,'TLS and aborted HTTPS peer closure')
  assert.deepEqual(failures,[]);await f.close()
  t.diagnostic(JSON.stringify({bytes:payload.length,digest,streamBackpressure,heldCloses,protocol:result.good.protocol,untrusted:result.untrusted,hostname:result.hostname}))
})
