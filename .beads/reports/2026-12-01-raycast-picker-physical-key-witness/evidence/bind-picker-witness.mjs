import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const approvedBase = 'ab9dcebdef2b1e7bd3ca0c189dae8683ab6b0446417e372d8d677f76d715f911'
const baseGuide = 'ba9c0f1a7304a36987be90e34a9d899a9f1d124b0b3985fe0fb89e628cfb0886'
const sha = bytes => hash('sha256', bytes)
const edit = (source, before, after) => {
  assert.equal(source.split(before).length, 2, before)
  return source.replace(before, () => after)
}
const pickerInstruction = 'Press **Tab** or **Shift–Tab** until **Color** is focused. Press **Return**, type **red**, then press **Return**. When **Red** is selected, press **Tab** until the **Tags** search field has focus. Type **green** and press **Return** to add **Green**. With the search box empty, press **Delete** (⌫) once to remove **Green**, then press **Esc** to close the choices.'

export function bindPickerWitness({ runner, guide, observerSha256 }) {
  assert.equal(sha(runner), approvedBase, 'Use the exact combined Date and Confirmation host')
  assert.equal(sha(guide), baseGuide, 'Use its matching operator guide')
  assert.match(observerSha256, /^[a-f0-9]{64}$/u)

  let worker = runner.toString('utf8')
  const report = '      const commandReport={fixtures:fixtures.identity}'
  worker = edit(worker, report, report + '\n      let readPickerKeyboardSummary')
  const ready = '        commandReport.operatorWindow=continuation.startOperatorWindow()'
  worker = edit(worker, ready, [
    "        const pickerObserver=resolve(import.meta.dirname,'../..','picker-keyboard-observer.mjs')",
    '        assert.equal(realpathSync(pickerObserver),pickerObserver)',
    '        assert.equal(fileHash(pickerObserver),' + JSON.stringify(observerSha256) + ')',
    '        const {attachPickerKeyboardObserver,summarizePickerKeyboard}=await import(pathToFileURL(pickerObserver).href)',
    "        commandReport.pickerFocus=await attachPickerKeyboardObserver(cdp,step=>phase('picker-keyboard-step-observed',step))",
    '        readPickerKeyboardSummary=summarizePickerKeyboard',
    ready,
  ].join('\n'))
  const oldInline = '          "Click the Pick Action Date button at the bottom of the form.'
  worker = edit(worker, oldInline,
    '          ' + JSON.stringify(pickerInstruction.replaceAll('**', '')) + ',\n' + oldInline)
  const waitEnd = '            timedActionDateOnly:true})\n          :await waitForQuit()'
  worker = edit(worker, waitEnd, [
    '            timedActionDateOnly:true}).finally(()=>{commandReport.pickerKeyboard=readPickerKeyboardSummary(commandReport)})',
    '          :await waitForQuit()',
  ].join('\n'))
  const focusAssertion = "          assert.equal(missing.length,0,'Physical keys and focus still pending: '+missing.join(', '))"
  worker = edit(worker, focusAssertion, [
    focusAssertion,
    '          const {steps,dropdownCallback,tagsCallback}=commandReport.pickerKeyboard',
    '          assert.ok(steps.every(step=>step.observed)&&dropdownCallback&&tagsCallback,',
    "            'The physical picker steps and both matching callbacks must be recorded')",
  ].join('\n'))
  let operatorGuide = guide.toString('utf8')
  operatorGuide = edit(operatorGuide, 'This check follows keyboard focus through Calendar, Actions and one confirmation.',
    'This check follows keyboard focus through Calendar, Actions, one confirmation, Color and Tags.')
  operatorGuide = edit(operatorGuide, '\n5. Click the **Pick Action Date** button at the bottom of the form.',
    '\n5. ' + pickerInstruction + '\n6. Click the **Pick Action Date** button at the bottom of the form.')
  operatorGuide = edit(operatorGuide, '\n6. Press **Esc**. When launcher search returns',
    '\n7. Press **Esc**. When launcher search returns')
  return { worker, operatorGuide }
}

function pinnedFile({ path, sha256, bytes }) {
  assert.equal(realpathSync(path), path)
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && before.uid === BigInt(process.getuid()) && before.nlink === 1n)
  const content = readFileSync(path)
  const after = lstatSync(path, { bigint: true })
  for (const key of ['ino', 'dev', 'size', 'mtimeNs', 'ctimeNs']) assert.equal(after[key], before[key], path)
  if (sha256) assert.equal(sha(content), sha256, path)
  if (bytes) assert.equal(content.length, bytes, path)
  return content
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [statePath, output, ...extra] = process.argv.slice(2)
  assert.ok(statePath && output && extra.length === 0, 'Supply the current live execution state and a new output directory')
  const state = JSON.parse(pinnedFile({ path: statePath }))
  assert.equal(state.guiLive, false)
  const staged = state.currentCombinedIpadFocusDD11
  assert.deepEqual([staged.appLaunched, staged.copyClaimed, staged.launchApproved], [false, false, false])
  const config = JSON.parse(pinnedFile(staged.config))
  const stage = JSON.parse(pinnedFile(staged.stage))
  assert.equal(stage.product, config.product)
  assert.deepEqual(config.stage, staged.stage)
  assert.equal(existsSync(join(stage.root, 'prepared-installation.claimed')), false)
  assert.ok(existsSync(stage.app))
  const runner = pinnedFile(stage.runner)
  const guide = pinnedFile(config.guide)
  const root = import.meta.dirname
  const observerPath = join(root, 'picker-keyboard-observer.mjs')
  const observer = pinnedFile({ path: observerPath })
  const outputs = bindPickerWitness({ runner, guide, observerSha256: sha(observer) })
  assert.equal(dirname(output), root, 'Write the review files under the private check folder')
  mkdirSync(output, { mode: 0o700 })
  const workerPath = join(output, 'host/scripts/raycast-packaged-desktop-proof.mjs')
  mkdirSync(dirname(workerPath), { recursive: true, mode: 0o700 })
  const save = (path, content) => {
    const bytes = Buffer.from(content)
    writeFileSync(path, bytes, { mode: 0o600, flag: 'wx', flush: true })
    return { path, bytes: bytes.length, sha256: sha(bytes) }
  }
  const copy = save(join(output, 'picker-keyboard-observer.mjs'), observer)
  const worker = save(workerPath, outputs.worker)
  const operatorGuide = save(join(output, 'date-confirmation-picker-guide.md'), outputs.operatorGuide)
  assert.equal(existsSync(join(stage.root, 'prepared-installation.claimed')), false)
  const receipt = {
    product: stage.product, oldStage: staged.stage, originalRunner: stage.runner, originalGuide: config.guide,
    newRunner: worker, newGuide: operatorGuide, observer: copy,
    appLaunched: false, preparedInstallClaimed: false, newInstallationStaged: false,
    oldApprovalReused: false, requiresFreshForegroundApproval: true,
  }
  console.log(JSON.stringify(save(join(output, 'worker-and-guide.json'), JSON.stringify(receipt, null, 2) + '\n')))
}
