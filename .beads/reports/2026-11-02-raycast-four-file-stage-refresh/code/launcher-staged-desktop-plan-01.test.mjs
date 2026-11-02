import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDesktopRefreshPlan } from './launcher-staged-file-refresh-01.mjs'
const original = [
  {
    "source": "dist/client.js",
    "target": ".stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js",
    "sourcePin": {
      "bytes": 669587,
      "sha256": "192b0a10fb2bbe362a1e6afedd392bc7e28b3c253732d61a85d6e74468839fde",
      "identity": {
        "dev": "16777234",
        "ino": "521796172",
        "uid": "501",
        "mode": "33188",
        "size": "669587",
        "mtimeNs": "1793598833533836288",
        "ctimeNs": "1793598833533836288"
      }
    },
    "targetPin": {
      "bytes": 657893,
      "sha256": "260b2b3605a606b3e10fbf4f13f5977806a3bcb0f0f27248de94b288bb0fe4ce",
      "identity": {
        "dev": "16777234",
        "ino": "469411290",
        "uid": "501",
        "mode": "33188",
        "size": "657893",
        "mtimeNs": "1793331224240067153",
        "ctimeNs": "1793331224240067153"
      }
    }
  },
  {
    "source": "dist/client.js.map",
    "target": ".stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js.map",
    "sourcePin": {
      "bytes": 1277836,
      "sha256": "7dd6bdf00d18fccccaa5d8fb4c875be6ab13db4fb1bd7d5ffd14df89bc0a9ce0",
      "identity": {
        "dev": "16777234",
        "ino": "521796171",
        "uid": "501",
        "mode": "33188",
        "size": "1277836",
        "mtimeNs": "1793598833533872413",
        "ctimeNs": "1793598833533872413"
      }
    },
    "targetPin": {
      "bytes": 1250607,
      "sha256": "2fb78ad1f1eaedf12400f17e041fc3a0b39e80d56a4c51b379c7d055555cea7d",
      "identity": {
        "dev": "16777234",
        "ino": "469411291",
        "uid": "501",
        "mode": "33188",
        "size": "1250607",
        "mtimeNs": "1793331224243538648",
        "ctimeNs": "1793331224243538648"
      }
    }
  },
  {
    "source": "dist/plugins/skins/client.js",
    "target": ".stage/dsh-runtime/node_modules/@tockteam/skins/dist/client.js",
    "sourcePin": {
      "bytes": 1954522,
      "sha256": "e654b8c278cbca2273c791ec4eac2bf58658adaa44c4691b1b00fb85764a894e",
      "identity": {
        "dev": "16777234",
        "ino": "521796167",
        "uid": "501",
        "mode": "33188",
        "size": "1954522",
        "mtimeNs": "1793598833520388571",
        "ctimeNs": "1793598833520388571"
      }
    },
    "targetPin": {
      "bytes": 1953640,
      "sha256": "3defd363de430779968e9112e4cd9dc571a423a2155143408c08205e65bccfd5",
      "identity": {
        "dev": "16777234",
        "ino": "469420595",
        "uid": "501",
        "mode": "33188",
        "size": "1953640",
        "mtimeNs": "1793331225346597919",
        "ctimeNs": "1793331225346597919"
      }
    }
  },
  {
    "source": "dist/plugins/trusted-raycast/runtime.js",
    "target": ".stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/runtime.js",
    "sourcePin": {
      "bytes": 132913,
      "sha256": "1af2767994f983046db3e6c9fd3ff0f0c64081f7ef3f06ca9cb37adcfc65308d",
      "identity": {
        "dev": "16777234",
        "ino": "521796131",
        "uid": "501",
        "mode": "33188",
        "size": "132913",
        "mtimeNs": "1793598832955759456",
        "ctimeNs": "1793598832955759456"
      }
    },
    "targetPin": {
      "bytes": 123722,
      "sha256": "7a6aef508cca38c9b24efd3e977456d0d28db679c82a19ea02c4ec73de533538",
      "identity": {
        "dev": "16777234",
        "ino": "469411305",
        "uid": "501",
        "mode": "33188",
        "size": "123722",
        "mtimeNs": "1793331224246521174",
        "ctimeNs": "1793331224246521174"
      }
    }
  }
]
const copy = value => JSON.parse(JSON.stringify(value))
test('desktop plan rejects an omitted approved bundle', () => {
 assert.throws(() => createDesktopRefreshPlan(copy(original).slice(0,3)))
})
test('desktop plan rejects a substituted destination', () => {
 const files=copy(original);files[3].target='.stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/other.js'
 assert.throws(() => createDesktopRefreshPlan(files))
})
test('desktop plan rejects a substituted source', () => {
 const files=copy(original);files[0].source='dist/preload.js';assert.throws(() => createDesktopRefreshPlan(files))
})
test('desktop plan rejects a duplicate bundle', () => {
 const files=copy(original);files[1]=copy(files[0]);assert.throws(() => createDesktopRefreshPlan(files))
})
test('desktop plan rejects an extra bundle', () => {
 const files=copy(original);files.push(copy(files[0]));assert.throws(() => createDesktopRefreshPlan(files))
})
test('desktop plan preserves the four approved mappings in order', () => {
 assert.deepEqual(createDesktopRefreshPlan(copy(original)),original)
})
test('desktop plan snapshots source and target identity data', () => {
 const input=copy(original),plan=createDesktopRefreshPlan(input)
 input[0].sourcePin.identity.ino='999';input[1].targetPin.sha256='0'.repeat(64);input.reverse()
 assert.deepEqual(plan,original)
})
test('desktop plan rejects a reordered mapping', () => {
 assert.throws(() => createDesktopRefreshPlan(copy(original).reverse()))
})
test('desktop plan rejects an invalid source digest', () => {
 const files=copy(original);files[0].sourcePin.sha256='bad';assert.throws(() => createDesktopRefreshPlan(files))
})
test('desktop plan rejects inconsistent old byte metadata', () => {
 const files=copy(original);files[0].targetPin.bytes++;assert.throws(() => createDesktopRefreshPlan(files))
})
test('desktop plan rejects a changed source owner', () => {
 const files=copy(original);files[0].sourcePin.identity.uid='0';assert.throws(() => createDesktopRefreshPlan(files))
})
