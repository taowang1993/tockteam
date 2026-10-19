import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

/** Read exact Main bindings for fake-app proof, without importing or launching Electron. */
export function commandLinkMainBinding(name) {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const found = []
  const visit = node => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) found.push(node.getText(source))
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === name && node.initializer) found.push(node.initializer.getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(found.length, 1, `Use the unique production Main binding: ${name}`)
  return found[0]
}

export function commandLinkMainEvent(event) {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const found = []
  const visit = node => {
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'app.on' && node.arguments[0]?.text === event) found.push(node.arguments[1].getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(found.length, 1, `Use the unique production Electron event: ${event}`)
  return found[0]
}

export function commandLinkBootstrapSection(part) {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const bootstrap = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'bootstrap')
  assert.ok(bootstrap?.body)
  const matches = []
  const hasCall = (node, name) => {
    let found = false
    const visit = node => { if (ts.isCallExpression(node) && node.expression.getText(source) === name) found = true; ts.forEachChild(node, visit) }
    visit(node); return found
  }
  if (part === 'registration') {
    for (const statement of bootstrap.body.statements) if (ts.isIfStatement(statement) && hasCall(statement, 'app.setAsDefaultProtocolClient')) matches.push(statement.getText(source))
  } else if (part === 'lock') {
    const visit = node => { if (ts.isCallExpression(node) && node.expression.getText(source) === 'app.requestSingleInstanceLock') matches.push(node.getText(source)); ts.forEachChild(node, visit) }
    visit(bootstrap)
  } else if (part === 'startup') {
    const statements = bootstrap.body.statements
    const start = statements.findIndex(node => ts.isExpressionStatement(node) && ts.isCallExpression(node.expression) && node.expression.expression.getText(source) === 'buildMenu')
    const end = statements.findIndex(node => ts.isExpressionStatement(node) && ts.isAwaitExpression(node.expression) && hasCall(node, 'restartRuntime'))
    assert.ok(start >= 0 && end > start)
    matches.push(statements.slice(start, end).map(node => node.getText(source)).join('\n'))
  }
  assert.equal(matches.length, 1, `Use the unique production startup section: ${part}`)
  return matches[0]
}
