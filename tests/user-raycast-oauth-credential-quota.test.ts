import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

test('public clients cannot create more than thirty-two provider credential files in one installation', { timeout: 30000 }, async t => {
  const values = new Map<string, string>()
  const secure = { isAvailable: () => true, encrypt: (value: string) => { const key = randomUUID(); values.set(key, value); return key }, decrypt: (key: string) => { const value = values.get(key); if (value === undefined) throw Error('Fake ciphertext is unavailable'); return value } }
  const source = `
    exports.default=function Quota(){const[result,setResult]=React.useState('Loading');React.useEffect(()=>{void(async()=>{try{
      let accepted=0,failed=false;const client=id=>new api.OAuth.PKCEClient({redirectMethod:'web',providerId:id,providerName:'Quota Fixture'});
      for(let index=0;index<33;index++){try{await client('provider-'+index).setTokens({accessToken:'fake-quota-token'});accepted++}catch(error){if(error.message!=='OAuth credentials are unavailable')throw error;failed=true;break}}
      const first=client('provider-0'),retained=(await first.getTokens())?.accessToken==='fake-quota-token';
      await first.removeTokens();await client('replacement').setTokens({accessToken:'fake-replacement-token'});
      setResult(JSON.stringify({accepted,failed,retained,removed:(await first.getTokens())===undefined,replaced:(await client('replacement').getTokens())?.accessToken==='fake-replacement-token'}));
    }catch(error){setResult('Fixture Error: '+error.message)}})()},[]);return React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Credential Capacity',subtitle:result}))};
  `
  const f = await commandOwnerFixture(t, source, 'view', {}, 'oauth-quota-fixture', { oauthSecretCodec: secure })
  let lookups = 0
  const identify = f.catalog.idOf.bind(f.catalog)
  t.mock.method(f.catalog, 'idOf', (install: Parameters<typeof identify>[0]) => { lookups++; return identify(install) })
  await f.open()
  // The final patch follows 33 sequential writes, a removal, a replacement and readbacks.
  const result = await f.waitRuntime(message => (message.type === 'ready' || message.type === 'patch') && JSON.stringify(message.root).includes('accepted'), 20_000)
  const rows = (result.root as { children: Array<{ children: Array<{ props: { subtitle: string } }> }> }).children[0]!.children
  assert.deepEqual(JSON.parse(rows[0]!.props.subtitle), { accepted: 32, failed: true, retained: true, removed: true, replaced: true })
  assert.equal(readdirSync(join(f.root, 'installed', 'state')).filter(name => name.includes('.oauth.')).length, 32)
  assert.equal(lookups, 1, 'The manager captures its approved installation once and rechecks it directly thereafter')
  assert.doesNotMatch(JSON.stringify([...f.messages, ...f.runtimeMessages]), /fake-quota-token|fake-replacement-token/u)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
