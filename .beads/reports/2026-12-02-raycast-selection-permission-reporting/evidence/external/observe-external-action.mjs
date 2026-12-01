import assert from 'node:assert/strict'

export const selectionPermissionText = 'Error: macOS Accessibility permission is required for selected text'

export async function observeExternalAction(page, fixture, step) {
  const command = page.locator('[data-user-raycast="true"]')
  const row = command.locator('[data-item-id="' + fixture.id + '"]')
  const ready = row.getByText(fixture.readyStatus, {exact:true})
  const success = row.getByText(fixture.successStatus, {exact:true})
  const permission = fixture.kind === 'selection'
    ? command.locator(':scope > p[role="alert"][aria-live="polite"]').and(command.getByText(selectionPermissionText, {exact:true}))
    : undefined
  await row.click()
  await page.getByRole('button', {name:'Actions',exact:true}).click()
  const panel = page.getByRole('dialog', {name:'Extension Actions',exact:true})
  const action = panel.getByRole('option', {name:fixture.actionTitle,exact:true})
  assert.equal(await ready.isVisible(),true,'The expected owned result row was not ready')
  assert.equal(await success.count(),0,'The effect already had a successful result before this action')
  if (permission) assert.equal(await permission.count(),0,'A prior selection permission alert is still present')

  step.actionAttempted = true
  await action.click()
  const outcome = permission ? success.or(permission) : success
  await outcome.waitFor({state:'visible',timeout:30000})
  const permissionCount = permission ? await permission.count() : 0
  assert.ok(permissionCount <= 1,'More than one selection permission alert is present')
  if (permissionCount === 1) {
    assert.equal(await permission.isVisible(),true,'The owned selection permission alert is no longer visible')
    assert.equal(await success.count(),0,'Selection permission alert conflicts with a successful result')
    assert.equal(await ready.isVisible(),true,'The owned selection row changed after permission was refused')
    step.selectionPermissionAlert = selectionPermissionText
    return false
  }
  assert.equal(await success.isVisible(),true,'The expected result is no longer visible')
  step.status = fixture.successStatus
  return true
}
