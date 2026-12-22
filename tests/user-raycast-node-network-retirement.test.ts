import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createConnection, createServer } from 'node:net'
import { createServer as createHttpsServer } from 'node:https'
import { createServer as createTlsServer } from 'node:tls'
import { test } from 'node:test'
import { listenNetworkServer, networkCertificate, nodeNetworkFixture, until } from './fixtures/user-raycast-node-network.ts'

test('network fixture teardown waits for held sockets to close', { timeout: 15_000 }, async t => {
  const f = nodeNetworkFixture(t, 'held-socket')
  const server = createServer()
  const port = await listenNetworkServer(f, server)
  const accepted = once(server, 'connection')
  const client = createConnection({ host: '127.0.0.1', port })
  t.after(() => { client.destroy() })
  await Promise.all([once(client, 'connect'), accepted])
  // Leave the peer open for the fixture's teardown, as it would be after an early assertion failure.
  assert.equal(client.destroyed, false)
})

test('closing a selected view command retires its authenticated TLS and held HTTPS peers', { timeout: 30_000 }, async t => {
  const f = nodeNetworkFixture(t, 'retirement', 'view')
  const certificate = await networkCertificate(t, f)
  let tlsPeers = 0, closedTlsPeers = 0, heldResponses = 0, closedHeldResponses = 0, closedHttpsPeers = 0

  const tls = createTlsServer(certificate, socket => {
    tlsPeers++
    socket.on('error', () => {})
    socket.once('close', () => { closedTlsPeers++ })
  })
  tls.on('tlsClientError', () => {})
  const tlsPort = await listenNetworkServer(f, tls)

  const https = createHttpsServer(certificate, (_request, response) => {
    heldResponses++
    response.on('error', () => {})
    response.once('close', () => { if (!response.writableEnded) closedHeldResponses++ })
    response.writeHead(200, { 'content-type': 'application/octet-stream' })
    response.flushHeaders()
  })
  https.on('tlsClientError', () => {})
  https.on('secureConnection', socket => {
    socket.on('error', () => {})
    socket.once('close', () => { closedHttpsPeers++ })
  })
  const httpsPort = await listenNetworkServer(f, https)

  const code = `
    const React=require('react'),api=require('@raycast/api'),fs=require('node:fs'),path=require('node:path'),tls=require('node:tls'),https=require('node:https');
    const marker=${JSON.stringify(f.marker)},ca=fs.readFileSync(path.join(api.environment.assetsPath,'ca.pem'));
    exports.default=function Command(){
      const [ready,setReady]=React.useState(false);
      React.useEffect(()=>{
        let tlsReady=false,httpsReady=false,reported=false;
        const report=()=>{
          if(!tlsReady||!httpsReady||reported)return;
          reported=true;
          fs.writeFileSync(marker+'.pending',JSON.stringify({pid:process.pid}));
          fs.renameSync(marker+'.pending',marker);
          setReady(true);
        };
        const socket=tls.connect({host:'127.0.0.1',port:${tlsPort},ca,servername:'localhost'});
        socket.on('error',()=>{});socket.once('secureConnect',()=>{if(socket.authorized){tlsReady=true;report()}});
        const request=https.get({host:'127.0.0.1',port:${httpsPort},path:'/held',ca,agent:false},response=>{
          response.on('error',()=>{});if(response.statusCode===200){httpsReady=true;report()}
        });request.on('error',()=>{});
        return ()=>{request.destroy();socket.destroy()};
      },[]);
      return React.createElement(api.List,{isLoading:!ready},React.createElement(api.List.Item,{title:ready?'Node Network Ready':'Opening authenticated local connections'}));
    };
  `
  await f.start(code, { 'ca.pem': certificate.cert })
  await until(() => f.messages.some(message => message.type === 'ready' && JSON.stringify(message.root).includes('Opening authenticated local connections')) ? true : undefined, 'initial normal List projection')
  const result = await f.result<{ pid: number }>()
  assert.equal(result.pid, [...f.pids][0])
  await until(() => f.messages.some(message => (message.type === 'ready' || message.type === 'patch') && JSON.stringify(message).includes('Node Network Ready')) ? true : undefined, 'normal ready List projection after both TLS connections were ready')
  assert.equal(tlsPeers, 1)
  assert.equal(heldResponses, 1)
  assert.deepEqual(f.errors, [])
  assert.deepEqual(f.nativeEffects, [])

  await f.close()
  await until(() => closedTlsPeers === 1 && closedHttpsPeers === 1 && closedHeldResponses === 1 ? true : undefined, 'both TLS peers and the held HTTPS response to close')
  assert.equal(f.manager.childPid, undefined)
  assert.deepEqual(f.errors, [])
  assert.deepEqual(f.nativeEffects, [])
  t.diagnostic(JSON.stringify({ processGroups: [...f.pids], tlsPeers, closedTlsPeers, httpsPeers: closedHttpsPeers, heldResponses, closedHeldResponses }))
})
