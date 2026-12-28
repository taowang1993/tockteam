import { createHash } from 'node:crypto'

// This check takes request bodies from the simulated provider. It never contacts Linear.
export function auditRead(graphql, schema, { query, variables = {} }) {
  if (typeof query !== 'string' || Buffer.byteLength(query) > 60_000) throw new Error('Invalid query document')
  const document = graphql.parse(query)
  const operations = document.definitions.filter(node => node.kind === 'OperationDefinition')
  if (operations.length !== 1 || operations[0].operation !== 'query') throw new Error('Expected one read-only query')
  const errors = graphql.validate(schema, document)
  if (errors.length) throw new Error('The document does not match the schema')
  const definitions = operations[0].variableDefinitions ?? []
  const names = new Set(definitions.map(node => node.variable.name.value))
  if (!variables || typeof variables !== 'object' || Array.isArray(variables)
    || Object.keys(variables).some(key => !names.has(key))
    || graphql.getVariableValues(schema, definitions, variables).errors) throw new Error('Invalid query variables')
  return createHash('sha256').update(query).digest('hex')
}
