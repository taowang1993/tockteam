import assert from 'node:assert/strict'
import { createSocket, type Socket } from 'node:dgram'
import { test } from 'node:test'
import { nodeNetworkFixture, until } from './fixtures/user-raycast-node-network.ts'

const payload = Buffer.alloc(8 * 1024)
for (let index = 0; index < payload.length; index++) payload[index] = (index * 31 + 17) & 255

test('a selected command exchanges exact binary UDP bytes over loopback and observes socket closure', { timeout: 20_000 }, async t => {
  const f = nodeNetworkFixture(t, 'dgram-echo')
  const server = createSocket('udp4'), serverErrors: string[] = []
  let serverClosed = false
  let received: { bytes: Buffer; address: string; port: number } | undefined
  server.on('error', error => serverErrors.push(error.message))
  server.on('close', () => { serverClosed = true })
  server.on('message', (bytes, remote) => {
    received = { bytes: Buffer.from(bytes), address: remote.address, port: remote.port }
    server.send(bytes, remote.port, remote.address, error => { if (error) serverErrors.push(error.message) })
  })
  f.own(async () => {
    if (!serverClosed) await new Promise<void>((resolve, reject) => {
      try { server.close(resolve) } catch (error) { reject(error) }
    })
    assert.equal(serverClosed, true)
    assert.deepEqual(serverErrors, [])
  })
  const port = await new Promise<number>((resolve, reject) => {
    const fail = (error: Error): void => reject(error)
    server.once('error', fail)
    server.bind(0, '127.0.0.1', () => {
      server.off('error', fail)
      const address = server.address()
      assert.ok(address && typeof address !== 'string')
      resolve(address.port)
    })
  })

  const marker = f.marker
  const command = `
    const dgram=require('node:dgram'),fs=require('node:fs');
    const marker=${JSON.stringify(marker)},port=${port};
    const fail=message=>{throw Error(message)};
    exports.default=async()=>{
      const socket=dgram.createSocket('udp4'),errors=[];
      socket.on('error',error=>errors.push(error.code||error.message));
      await new Promise((resolve,reject)=>{socket.once('error',reject);socket.bind(0,'127.0.0.1',resolve)});
      const local=socket.address();if(local.address!=='127.0.0.1')fail('UDP client escaped loopback');
      const bytes=Buffer.alloc(${payload.length});for(let i=0;i<bytes.length;i++)bytes[i]=(i*31+17)&255;
      const response=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('UDP echo timed out')),5000);socket.once('message',(data,remote)=>{clearTimeout(timer);resolve({data,remote})})});
      await new Promise((resolve,reject)=>socket.send(bytes,port,'127.0.0.1',error=>error?reject(error):resolve()));
      const echoed=await response;if(echoed.remote.address!=='127.0.0.1'||!echoed.data.equals(bytes))fail('UDP binary echo changed');
      await new Promise(resolve=>{socket.once('close',resolve);socket.close()});
      let postCloseCode='';try{await new Promise((resolve,reject)=>socket.send(Buffer.from([1]),port,'127.0.0.1',error=>error?reject(error):resolve()))}catch(error){postCloseCode=error.code||''}
      const receipt={pid:process.pid,localAddress:local.address,localPort:local.port,remoteAddress:echoed.remote.address,byteLength:echoed.data.length,bytesHex:echoed.data.toString('hex'),closeEvent:true,postCloseCode,errors};
      fs.writeFileSync(marker+'.pending',JSON.stringify(receipt));fs.renameSync(marker+'.pending',marker);
    };
  `
  await f.start(command)
  await f.outcome()
  const result = await f.result<{ pid: number; localAddress: string; localPort: number; remoteAddress: string; byteLength: number; bytesHex: string; closeEvent: boolean; postCloseCode: string; errors: string[] }>()
  assert.deepEqual(received?.bytes, payload)
  assert.equal(received?.address, '127.0.0.1')
  assert.equal(received?.port, result.localPort)
  assert.equal(result.localAddress, '127.0.0.1')
  assert.equal(result.remoteAddress, '127.0.0.1')
  assert.equal(result.byteLength, payload.length)
  assert.equal(result.bytesHex, payload.toString('hex'))
  assert.equal(result.closeEvent, true)
  assert.equal(result.postCloseCode, 'ERR_SOCKET_DGRAM_NOT_RUNNING')
  assert.deepEqual(result.errors, [])
  await until(() => received ? true : undefined, 'parent received loopback UDP payload')
  assert.deepEqual(serverErrors, [])
  assert.deepEqual(f.nativeEffects, [])
})

test('closing a selected view command releases its exact loopback UDP port', { timeout: 20_000 }, async t => {
  const f = nodeNetworkFixture(t, 'dgram-port-release', 'view')
  let probe: Socket | undefined
  let probeClosed = false
  f.own(async () => {
    if (probe && !probeClosed) await new Promise<void>((resolve, reject) => {
      try { probe!.once('close', resolve); probe!.close() } catch (error) { reject(error) }
    })
  })
  const command = `
    const React=require('react'),{List}=require('@raycast/api'),dgram=require('node:dgram'),fs=require('node:fs');
    const marker=${JSON.stringify(f.marker)};
    exports.default=function Command(){
      React.useEffect(()=>{
        const socket=dgram.createSocket('udp4');socket.on('error',()=>{});
        socket.bind(0,'127.0.0.1',()=>{const address=socket.address();fs.writeFileSync(marker+'.pending',JSON.stringify({pid:process.pid,address:address.address,port:address.port}));fs.renameSync(marker+'.pending',marker)});
        return ()=>socket.close();
      },[]);
      return React.createElement(List,null,React.createElement(List.Item,{title:'UDP Port Fixture'}));
    };
  `
  await f.start(command)
  const detail = await f.result<{ pid: number; address: string; port: number }>()
  assert.equal(detail.address, '127.0.0.1')
  assert.ok(detail.port > 0 && detail.port <= 65535)
  assert.ok(f.messages.some(message => message.type === 'ready'))
  assert.deepEqual(f.errors, [])

  await f.close()
  probe = createSocket('udp4')
  probe.on('close', () => { probeClosed = true })
  const probeErrors: string[] = []
  probe.on('error', error => probeErrors.push(error.message))
  await new Promise<void>((resolve, reject) => {
    const fail = (error: Error): void => reject(error)
    probe!.once('error', fail)
    probe!.bind(detail.port, '127.0.0.1', () => { probe!.off('error', fail); resolve() })
  })
  const address = probe.address()
  assert.ok(address && typeof address !== 'string')
  assert.equal(address.address, '127.0.0.1')
  assert.equal(address.port, detail.port)
  await new Promise<void>((resolve, reject) => {
    try { probe!.once('close', resolve); probe!.close() } catch (error) { reject(error) }
  })
  assert.deepEqual(probeErrors, [])
  assert.deepEqual(f.nativeEffects, [])
})
