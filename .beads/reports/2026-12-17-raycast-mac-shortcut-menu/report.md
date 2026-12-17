# Mac Shortcut Menu Ownership

**Passed on December 17, 2026.** The original menu handled one selection after a separate command finished. The Mac launcher stayed hidden in every window sample. The app quit normally with no launcher errors.

## What Happened

1. Control–Shift–M opened **Check Shortcut Menu**. Session 1 supplied **Shortcut Menu Ready** and an enabled **Shortcut Menu Item** with action `action-0`.
2. Control–Shift–K ran **Check Shortcut Without a View** once. Session 2 reported success 13.122 seconds after the menu was ready.
3. The app displayed a 193 × 34 point native popup on the extended iPad. The operator reported **Shortcut Menu Item**. Session 1 received the left click, supplied **Menu Item Chosen** as the new title and acknowledged `action-0` once. The metadata arrived 14.734 seconds after session 2 succeeded. The operator did not separately confirm the changed title.

The [event record](result.json) uses local sequence numbers for the two sessions. The observer read the test app’s shortcut and extension events and sampled only its windows. It generated no system input. The test app ran on Sidecar at 750 × 475 CSS pixels and 2× scale. The launcher was hidden before the first shortcut.

## Test Conditions

The fresh, locally signed build used `2083c25e`. All 208 compiled files matched the preceding [keyboard build](../2026-12-17-raycast-mac-shortcut-conflict/report.md). Only the test extension changed for this interaction. The earlier menu item had no callback. This version keeps the menu active for up to 42 seconds using the SDK loading state. The click ends that state early. The result covers a live menu across an independent command. Reopening a menu after its worker exits is a different case.

The first preparation check rejected an incomplete shortcut map before launch. The corrected map resolved all four commands. Only the menu and silent command were bound in the app. The rehearsal covered nine steps with simulated registration and menu tracking. The subsequent physical run supplied the native observations above. A replay of the saved run rejected eight altered records, including a changed session, a duplicate shortcut and a failed cleanup.

The driver requested a normal app quit and verified exit code 0. All 12 tracked process groups stopped. The temporary build, app and profile were removed after idle checks. Both test shortcuts and Option–Space were available again, and both default link handlers were unchanged.

The dedicated extended-display tool was unavailable. The formal display check, the native fallback dialog and the separate 735.324 ms menu restoration timing check remain open under `tockteam-qwzg.10.4.5`.

## Test Menu Source

This file replaces only `menu.js` in the guarded shortcut fixture from `12511ede`.

```js
const { MenuBarExtra, updateCommandMetadata } = require('@raycast/api')
const { createElement, useEffect, useState } = require('react')

exports.default = function CheckShortcutMenu() {
  const [waiting, setWaiting] = useState(true)
  const [chosen, setChosen] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWaiting(false), 42000)
    return () => clearTimeout(timer)
  }, [])
  const select = async event => {
    await updateCommandMetadata({ subtitle: event.type === 'left-click' ? 'Menu Item Chosen' : 'Other Menu Choice' })
    setChosen(true)
    setWaiting(false)
  }
  return createElement(MenuBarExtra, {
    title: chosen ? 'Menu Item Chosen' : 'Shortcut Menu Ready',
    isLoading: waiting && !chosen
  }, createElement(MenuBarExtra.Item, { title: 'Shortcut Menu Item', onAction: select }))
}
```
