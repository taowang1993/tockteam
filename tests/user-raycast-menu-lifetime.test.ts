import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UserRaycastMenuLifetime } from '../src/user-raycast-menu-lifetime.ts'

test('loading has one sixty-second deadline across repeated renders even while the native menu is open', t => {
  let expired = 0
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const lifetime = new UserRaycastMenuLifetime(() => expired++)
  t.after(() => lifetime.close())
  lifetime.setOpen(true); lifetime.setLoading(true)
  t.mock.timers.tick(30000); lifetime.setLoading(true)
  t.mock.timers.tick(29999); assert.equal(expired, 0)
  t.mock.timers.tick(1); assert.equal(expired, 1)
})

test('settled idle menus have no deadline and completed loading or teardown cancels owned timers', t => {
  let expired = 0
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const lifetime = new UserRaycastMenuLifetime(() => expired++)
  lifetime.setLoading(true); t.mock.timers.tick(1000); lifetime.setLoading(false)
  t.mock.timers.tick(120000); lifetime.setOpen(true); t.mock.timers.tick(120000)
  lifetime.setOpen(false); t.mock.timers.tick(120000); assert.equal(expired, 0)
  lifetime.beginAction(); lifetime.setLoading(true); lifetime.close()
  t.mock.timers.tick(120000); assert.equal(expired, 0)
})

test('reopening and render churn cannot extend the running action but a promoted action gets its own deadline', t => {
  let expired = 0, now = 0
  t.mock.method(performance, 'now', () => now)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const lifetime = new UserRaycastMenuLifetime(() => expired++)
  t.after(() => lifetime.close())
  lifetime.beginAction(); now = 20000; t.mock.timers.tick(20000)
  lifetime.setOpen(true); now = 40000; t.mock.timers.tick(20000)
  lifetime.setOpen(false); lifetime.setOpen(false); lifetime.setLoading(false)
  now = 59999; t.mock.timers.tick(19999); assert.equal(expired, 0)
  lifetime.endAction(); lifetime.beginAction()
  now = 60000; t.mock.timers.tick(1); assert.equal(expired, 0)
  now = 119998; t.mock.timers.tick(59998); assert.equal(expired, 0)
  now = 119999; t.mock.timers.tick(1); assert.equal(expired, 1)
})
