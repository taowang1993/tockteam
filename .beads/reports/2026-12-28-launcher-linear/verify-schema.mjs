import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { auditRead } from './audit-read.mjs'
const require = createRequire(import.meta.url)
const g = { ...require(process.argv[2]), ...require(process.argv[2] + '/execution/values.js') }
const schema = g.buildSchema('type Query { count(limit: Int!): Int } type Mutation { edit: Int }')
const test = (query, variables) => auditRead(g, schema, { query, variables })
const valid = 'query List($n: Int!) { count(limit: $n) }'
assert.match(test(valid, { n: 3 }), /^[0-9a-f]{64}$/u)
assert.throws(() => test('query { obsolete }'))
assert.throws(() => test('mutation { edit }'), /one read-only query/)
assert.throws(() => test('query A { count(limit: 3) } query B { count(limit: 4) }'), /one read-only query/)
assert.throws(() => test(valid, { n: 'sample-private-value' }), e => e.message === 'Invalid query variables')
assert.throws(() => test(valid, { n: 2, surprise: true }), /Invalid query variables/)
assert.throws(() => test(valid, {}), /Invalid query variables/)
const published = g.buildSchema(readFileSync(process.argv[3], 'utf8'))
assert.deepEqual(g.validateSchema(published), [])
assert.match(auditRead(g, published, { query: 'query { viewer { id } }' }), /^[0-9a-f]{64}$/u)
assert.throws(() => auditRead(g, published, { query: 'query { viewer { obsoleteFieldForThisTest } }' }))
console.log('10 checks passed')
