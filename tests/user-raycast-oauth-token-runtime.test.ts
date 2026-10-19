import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

test('Linear PKCE token metadata and mutable snapshots survive a real child projection', { timeout: 20000 }, async t => {
  const module = `
    const {OAuth,List}=require('@raycast/api');
    const revoked=new Set();
    global.fetch=async(input,options)=>{
      if(String(input)!=='https://api.linear.app/oauth/revoke'||options?.method!=='POST')throw Error('Unexpected fake OAuth request');
      const token=new URLSearchParams(String(options.body)).get('token');
      if(!['fixture-access-token','fixture-refresh-token'].includes(token)||revoked.has(token))throw Error('Fake cleanup used a changed or repeated token');
      revoked.add(token);
      return {status:200};
    };
    const client=new OAuth.PKCEClient({providerId:'linear',redirectMethod:OAuth.RedirectMethod.Web});
    const supplied={accessToken:'fixture-access-token',refreshToken:'fixture-refresh-token',idToken:'fixture-id-token',expiresIn:60,scope:['read','issues']};
    exports.default=function TokenSnapshot(){
      const [result,setResult]=React.useState('Loading fake OAuth snapshot');
      React.useEffect(()=>{let live=true;void(async()=>{
        try{
        await client.setTokens(supplied);
        const first=await client.getTokens();
        if(!first||!(first.updatedAt instanceof Date))throw Error('Missing SDK token metadata');
        const updatedAt=first.updatedAt.toISOString(),expiredAtStart=first.isExpired();
        const storedAt=first.updatedAt.getTime(),realNow=Date.now;
        supplied.accessToken='mutated-input-token';supplied.refreshToken='mutated-input-refresh';supplied.expiresIn=1;supplied.scope[0]='mutated input';
        first.accessToken='mutated-return-token';first.refreshToken='mutated-return-refresh';first.expiresIn=1;first.scope='mutated return';first.updatedAt.setTime(0);
        const second=await client.getTokens();
        if(!second||!(second.updatedAt instanceof Date))throw Error('Token snapshot disappeared');
        const inputAndReturnMutationIsolated=second.accessToken==='fixture-access-token'&&second.refreshToken==='fixture-refresh-token'&&second.idToken==='fixture-id-token'&&second.expiresIn===60&&second.scope==='read issues'&&second.updatedAt.toISOString()===updatedAt;
        second.updatedAt.setTime(0);second.accessToken='another-mutated-return';second.expiresIn=0;
        let beforeBoundary,atBuffer;
        try{Date.now=()=>storedAt+29999;beforeBoundary=second.isExpired();Date.now=()=>storedAt+30000;atBuffer=second.isExpired()}finally{Date.now=realNow}
        const third=await client.getTokens();
        if(!third)throw Error('Final token snapshot disappeared');
        const returnedDateIsolated=third.updatedAt instanceof Date&&third.updatedAt.toISOString()===updatedAt;
        await client.removeTokens();const cleanupOriginal=revoked.size===2&&(await client.getTokens())===null;
        if(live)setResult(JSON.stringify({scope:third.scope,expiresIn:third.expiresIn,updatedAt:third.updatedAt.toISOString(),updatedAtWasDate:third.updatedAt instanceof Date,expiredAtStart,expiredBeforeBuffer:beforeBoundary,expiredAtBuffer:atBuffer,inputAndReturnMutationIsolated,returnedDateIsolated,cleanupOriginal}));
        }catch(error){if(live)setResult('Fixture Error: '+error.message)}
      })();return()=>{live=false}},[]);
      return React.createElement(List,null,React.createElement(List.Item,{title:'OAuth Token Snapshot',subtitle:result}));
    };
  `
  const f = await commandOwnerFixture(t, module, 'view', {}, 'linear')
  f.denyEffects()
  const summaryFor = (root: unknown): string | undefined => {
    if (!root || typeof root !== 'object') return
    const node = root as { children?: Array<{ children?: Array<{ type?: unknown; props?: Record<string, unknown> }> }> }
    const item = node.children?.[0]?.children?.find(child => child.type === 'raycast-list-item' && child.props?.title === 'OAuth Token Snapshot')
    return typeof item?.props?.subtitle === 'string' ? item.props.subtitle : undefined
  }
  try {
    await f.open().catch(error => {
      t.diagnostic(JSON.stringify({ error: error instanceof Error ? error.message : String(error), errors: f.errors,
        runtime: f.runtimeMessages.map(message => ({ type: message.type, message: 'message' in message ? message.message : undefined })),
        messages: f.messages.map(message => ({ type: message.type, message: 'message' in message ? message.message : undefined })) }))
      throw error
    })
    await f.ready()
    let ready: UserRaycastMessage
    try {
      ready = await f.waitRuntime(message => (message.type === 'ready' || message.type === 'patch')
        && typeof summaryFor(message.root) === 'string' && summaryFor(message.root) !== 'Loading fake OAuth snapshot')
    } catch (error) {
      t.diagnostic(JSON.stringify({ error: error instanceof Error ? error.message : String(error), errors: f.errors,
        runtime: f.runtimeMessages.map(message => ({ type: message.type, message: 'message' in message ? message.message : undefined,
          row: 'root' in message ? summaryFor(message.root) : undefined })) }))
      throw error
    }
    const rows = (ready.root as { children: Array<{ children: Array<{ type: string; props: Record<string, unknown> }> }> }).children[0]!.children
    const summaryText = rows.find(node => node.type === 'raycast-list-item' && node.props.title === 'OAuth Token Snapshot')?.props.subtitle
    assert.equal(typeof summaryText, 'string')
    assert.doesNotMatch(summaryText as string, /^Fixture Error:/u)
    const summary = JSON.parse(summaryText as string) as Record<string, unknown>
    assert.equal(summary.scope, 'read issues')
    assert.equal(summary.expiresIn, 60)
    assert.equal(typeof summary.updatedAt, 'string')
    assert.ok(Number.isFinite(Date.parse(summary.updatedAt as string)))
    assert.ok(Math.abs(Date.now() - Date.parse(summary.updatedAt as string)) < 30_000)
    assert.equal(summary.updatedAtWasDate, true)
    assert.equal(summary.expiredAtStart, false)
    assert.equal(summary.expiredBeforeBuffer, false)
    assert.equal(summary.expiredAtBuffer, true)
    assert.equal(summary.inputAndReturnMutationIsolated, true)
    assert.equal(summary.returnedDateIsolated, true)
    assert.equal(summary.cleanupOriginal, true)
    assert.doesNotMatch(JSON.stringify(f.messages), /fixture-access-token|fixture-refresh-token|fixture-id-token|mutated-(?:input|return)/u)
    assert.deepEqual(f.errors, [])
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})
