import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { setImmediate as turn, setTimeout as settle } from 'node:timers/promises'
import { observeSavedMenuLiveWindow } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixed-live-window-01.mjs'
import { createUserRaycastDesktopMenu } from '/Users/taowang/projects/tockteam/src/user-raycast-desktop-menu.ts'

const config = {"moduleRoot":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-f601b738-ba9a-4a47-aee4-97f457beaeef.noindex","executable":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop","packagedNativePath":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node","icon":{"path":"/Users/taowang/projects/tockteam/assets/icon.png","bytes":23740,"sha256":"6d71ab68d14fa45a73cf454bb23fc42dd7779101a56edf9ce7e18d7b44d0bd69","identity":{"dev":"16777234","ino":"1959487","uid":"501","mode":"33188","size":"23740","mtimeNs":"1788196337884621632","ctimeNs":"1788196337884621632"}},"addons":{"control":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-native-tail-content-four-arm-probe-addons-01.noindex-unMjm5/control/menu-native.node","bytes":611616,"sha256":"374c4e19fa41fe0f218f9e557d5c710a03797afd92ed7867ae1a9c9301576c5f","identity":{"dev":"16777234","ino":"536643018","uid":"501","mode":"33261","size":"611616","mtimeNs":"1794140876568186059","ctimeNs":"1794140876568237516"},"className":"TockTeamNativeTailFourArmControl","omitTitle":0,"omitImage":0},"title-only":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-native-tail-content-four-arm-probe-addons-01.noindex-unMjm5/title-only/menu-native.node","bytes":611728,"sha256":"a58fea426f6f98d3af897e7ef61d1d54016ce32e9bf137cf4de0bff23c60625a","identity":{"dev":"16777234","ino":"536643028","uid":"501","mode":"33261","size":"611728","mtimeNs":"1794140879578332014","ctimeNs":"1794140879578386138"},"className":"TockTeamNativeTailFourArmTitleOnly","omitTitle":0,"omitImage":1},"image-only":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-native-tail-content-four-arm-probe-addons-01.noindex-unMjm5/image-only/menu-native.node","bytes":611728,"sha256":"889d99bc5b4cd3a7f68acddcb4418782868a964d9dbeedc7a37386c5c7719a0a","identity":{"dev":"16777234","ino":"536643036","uid":"501","mode":"33261","size":"611728","mtimeNs":"1794140882643580186","ctimeNs":"1794140882643636852"},"className":"TockTeamNativeTailFourArmImageOnly","omitTitle":1,"omitImage":0},"blank":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-native-tail-content-four-arm-probe-addons-01.noindex-unMjm5/blank/menu-native.node","bytes":611520,"sha256":"72ff005a5ecd01f3b3aaf2fef9464f24e1e1ec956d7eb17ebce9afa86fcc98e5","identity":{"dev":"16777234","ino":"536643043","uid":"501","mode":"33261","size":"611520","mtimeNs":"1794140885541392791","ctimeNs":"1794140885541447457"},"className":"TockTeamNativeTailFourArmBlank","omitTitle":1,"omitImage":1}},"expectedWires":[["Saved benchmark-005","5d1cc911241a897051c4c90b01786d2e663ab507e02141636925af17cfb196d3"],["Saved benchmark-062","18c4072a93862bfe98fc88f09b19aa78c0b3f19c44d37e0d6951519bf98852db"],["Saved benchmark-027","285ec3c0ff1e89be6ca3adb37268461f05efc6bda075dd7e5124293d946fba6b"],["Saved benchmark-006","677cb01797c3468014c40a00526375a3eb8b0f9e82ba17d7721047248b2ab844"],["Saved benchmark-016","cd73f2cc6254a46866d8339bc81c3d8bb6bbd037721c008c13a076189855804e"],["Saved benchmark-034","0bf17546c293685f9978cf8d8b05e0307222cfea36f56525eebbed2ce8004f80"],["Saved benchmark-059","631007a773faa33c6c3cc48f17400f1be9b8fb08587923efac533ee87ddf67bd"],["Saved benchmark-057","552fc7bf458b71520828b94ac01e35357deb237d76718fc8e9db5ab5e2c856e5"],["Saved benchmark-047","3e74bb31284b99c1eae457d3f7dfc12a98b2ebee96afb5c769b323f74e8312ad"],["Saved benchmark-051","98e7c422265ba4e2331d8d1f1d738d7db54643476849fbea6856304c1cb4e20c"],["Saved benchmark-003","9fb06a2abff3fa5f84772e479a6ee040bedee1cc320fa00ac6a8dafdbd1c58ac"],["Saved benchmark-040","8f0381e11282738724594cfc69abfa7a7b4ef0ed8580e01e25b6cc464ae8e3d7"],["Saved benchmark-028","79cb42ed0534eb2e6ec7b504e438ecd1ab3b1bd4de7d0e00bb8f8a178bef6941"],["Saved benchmark-036","36096fcda4bf28d99d3566c095e13baeef172b1994ad4877c7e7a9cc2837996c"],["Saved benchmark-007","47145b4b88c9bd8659a3c2f5957773142bb939e96bed734c50592469740f27b1"],["Saved benchmark-063","984519847a58d2fa16a5db7b6e82d7c0eb7ed3d0166fe1525048173017ae0ac2"],["Saved benchmark-046","55d54a81694a184c6bc10bba251469d7d929376b113938ba64505fe2bc93e818"],["Saved benchmark-043","bfaffd123a4bcb490a25178ed6727e1ad1d0594e828b663309307d293a10e0f2"],["Saved benchmark-018","73170c167b6a367402d47f903fde397c851632864851b35eb7e2f9517b1cee83"],["Saved benchmark-041","6fc2f0909cdb3840445a8651c44cf379abcfd66543f637ee24180579da49d4b9"],["Saved benchmark-030","a9e3402c56be5393b2721e3f13d300d0c2fce79dbf5f59e1e2cfe995fa9dee58"],["Saved benchmark-035","281fb696b6e685ba95d4e41f2ed02912b0ad7628ed3268f1989a4bc00322d50d"],["Saved benchmark-009","87050778a5768633f3214b6deee077174f41a713fe73282f2d8bc62b55483df4"],["Saved benchmark-021","b6c4ce697856318f05c87e583280f12803cf629c8ea013131eb6416d1106e409"],["Saved benchmark-012","31abea8c0e2fa5dea751fb874e701f6e1bf2bd3a338577656e1dd0942288b934"],["Saved benchmark-017","d2e67afc2aeb80eee8047671063073130b269ad45f228199f61cb40686c21e7e"],["Saved benchmark-058","6a5f8af98e927f372ed3e3ab6882f61d69a08e76c32429a900fbf43fce90033f"],["Saved benchmark-037","b5ba3009ed7a19b2b9ef2d051125626eed1adde36332842d215f7b84fbe26d4b"],["Saved benchmark-026","aa7cffefda31fd29423ee390b2efaa222cd181230f247c10968d750e2a0b78f8"],["Saved benchmark-008","d368be80c2a2d3fe0fae8c818cc430af3f0dd75c801d09272d6143a7661e01c4"],["Saved benchmark-000","84d745b13ccaa6672034821b607759217c8c5f3d48c318dac124eb27c9fae6a8"],["Saved benchmark-049","ffa14e7f5196de1d4d6d704385fea0b751a7962a3fc872789f4eaa2082175b7f"],["Saved benchmark-045","0a732be828122e6317bb84c5f2c976488a7efa587b7d7b18c823cf6e94ad8d74"],["Saved benchmark-056","38c42b425b9cd6bf1135e91d8cfaf7e0fbdcdd156cece9817aba5bdc6d99550e"],["Saved benchmark-038","32feb91f4e25acf2f240bd55f3f7498fc681689e83ee40f9dee17da024320f2e"],["Saved benchmark-004","0b317610b79c420326f9dda95353f48bdfba98737d12a45036fc4b6f97122333"],["Saved benchmark-032","a39c099df03ac658bef01db1367d48201a563bb912d9444fd9dcd2b320084fa5"],["Saved benchmark-033","c35fd9a4aaff59c4f45f4b8846f8731774973443797cd2c268616d4129d2c52e"],["Saved benchmark-019","90a517cae659518c7350bb565aeab33698b84d61a2cda355b3a9f6f5e5a7e8d7"],["Saved benchmark-023","11cd6127a1f85234698ee1f0724dcf83ce839db1020b0040fc60a54091fbc549"],["Saved benchmark-029","d6b0c2b0f846b7f0080a8a1f36cdd4343707ea5450de063069dc4966a0c6160c"],["Saved benchmark-048","c91f19d3e84fc2212c8b037c6f478422fe619b2888e315f971147119155570e2"],["Saved benchmark-050","443b3ea209656107699176dd72f5e1ced3c0e87a122104502d8db9303a366e88"],["Saved benchmark-001","37383d504b80e0ed51258039f1a212d3ac4e7c10329e1152c92315eb20dd4fad"],["Saved benchmark-025","701dcdd4f41fd6af9b9665bb7b12ba75d77cb124cd6b660d3d8af729fec39eaa"],["Saved benchmark-011","2f68b989be501b7f8f41b1fb62486420f051fd345c0c68b50c1d69dc3b17c4b2"],["Saved benchmark-054","8b3340fe0d60e5c5ea2dc88fd6da4c5e151f8e4c8fa064802b6238a377bd1666"],["Saved benchmark-060","d8862dc758baa0c37e940e6c30f8c6d716c637bda52080fcd1a9875bb9592150"],["Saved benchmark-061","b57ce424fe0c8954fb92a0ad193c7b2466e5b9d4b8be3f0da34475724bf174a0"],["Saved benchmark-022","b78f8157d83892a1e0a9f68f3df1484f5420ac606e625acd5d33f8cdfdc95589"],["Saved benchmark-042","31583d98f49b96a4d88d548d0014aa0309ee9568cce1e434ca1ae1a8bfff303f"],["Saved benchmark-055","9e8d56572b245327843879fb797feb20eaacd64edabea0c256964db534e22107"],["Saved benchmark-010","b513722049464bdc99c15afbed10c533196b0690b513a78bc2d3cc1e48af44e7"],["Saved benchmark-020","91d4e96f66e253e842d4f90b5559734e45ce4f7e352834511fe0de8b2908dc81"],["Saved benchmark-015","8b68d880afed81b56a51079a8ad8508c500f194d1c48ad624b7693ec78e2467d"],["Saved benchmark-044","8fa6c9f597c026c17b89bc7dcfb75707b97f52346a54922176fe8e33db771397"],["Saved benchmark-053","d4633114c02f10ae2f9fd0cbf6d860d17d532dc6fa648b166dae7813d1c15a9f"],["Saved benchmark-024","768368eebe7a1f875043a01b06d279e86bbfa6f3942a6f30498084e4a2e1aaca"],["Saved benchmark-013","c8b8971b0363afbc104934c78b19e74d3bf3403ca80029b00bdb931ecfd830a3"],["Saved benchmark-052","a8ab85802604411dc7cb6e63bcd8182404db34a7d5b13c1ae1c07130400f9e62"],["Saved benchmark-039","1a38250f907fbf9cf2304beb4299753fe1db597a2c9aab14318619195236dc71"],["Saved benchmark-014","c4e7abed28f062cd04cafb1e18cad5a91cc4a896479ff4083aab9c031e85a6cf"],["Saved benchmark-002","184641b1f7af961007f7ab02e0618c0ac06ec0dba63b579a9316d18b68f7e020"],["Saved benchmark-031","b044ff424ed6b35751fec80d25e182ae26548a96b2c72fdb4045fb78b9580478"]],"priorReadbacksSha256":"e3c61d97eed6a7b365ac7c98d4070ba895bbf9bcf385cf9d03c9eed63ea09e34","order":["control","title-only","blank","image-only","title-only","image-only","control","blank","image-only","blank","title-only","control","blank","control","image-only","title-only"]}
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const stable = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const loader = createRequire(import.meta.url)

function pinnedFile(pin, limit) {
  assert.ok(pin.bytes > 0 && pin.bytes <= limit)
  assert.equal(realpathSync(pin.path), pin.path)
  assert.deepEqual(stable(lstatSync(pin.path, { bigint: true })), pin.identity)
  const fd = openSync(pin.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(fd, { bigint: true })
    assert.ok(stat.isFile() && stat.nlink === 1n)
    assert.deepEqual(stable(stat), pin.identity)
    const bytes = readFileSync(fd)
    assert.equal(bytes.length, pin.bytes)
    assert.equal(hash(bytes), pin.sha256)
    assert.deepEqual(stable(fstatSync(fd, { bigint: true })), pin.identity)
    assert.deepEqual(stable(lstatSync(pin.path, { bigint: true })), pin.identity)
    return bytes
  } finally { closeSync(fd) }
}

const phase = async (pass, mode, binding, icon, current) => {
  const { omitTitle, omitImage } = config.addons[mode]
  await settle(250)
  await turn()
  assert.equal(current(), true)
  const entries = []
  const callbacks = { click: 0, tracking: 0, open: 0, send: 0 }
  const now = () => performance.now()
  let began, published, observed, nativeRows, closeMs, firstError, throughWindowCpuMs
  const closedRows = [], closeErrors = []
  try {
    began = now()
    const cpuAtStart = process.threadCpuUsage()
    for (const [title] of config.expectedWires) {
      const entry = { closeAttempts: 0 }
      entries.push(entry)
      entry.menu = createUserRaycastDesktopMenu({
        icon: () => icon,
        createNative(click, tracking) {
          entry.native = binding.create(
            (...args) => { callbacks.click++; click(...args) },
            (...args) => { callbacks.tracking++; tracking(...args) },
          )
          return {
            update(wire) {
              assert.equal(entry.wire, undefined, 'Only one cold update')
              entry.native.update(wire)
              entry.wire = wire
            },
            close() { entry.closeAttempts++; entry.native.close() },
          }
        },
        async open() { callbacks.open++; throw Error('The cold test cannot open a command') },
        send() { callbacks.send++; throw Error('The cold test cannot dispatch an action') },
        onTracking() { throw Error('The cold test cannot open a menu') },
        onError(error) { firstError ??= error },
      })
      entry.menu.restore({ title, tooltip: 'Saved Menu Help', icon: 'Circle' })
      if (firstError) throw firstError
    }
    published = now()
    observed = await observeSavedMenuLiveWindow({
      publishedAt: published, now, nextTurn: turn, delay: settle,
      sampleCpu: () => process.threadCpuUsage(), ensureCurrent: () => assert.equal(current(), true),
      durationMs: 500, stepMs: 8,
    })
    const usedCpu = process.threadCpuUsage(cpuAtStart)
    throughWindowCpuMs = (usedCpu.user + usedCpu.system) / 1000
    assert.equal(current(), true)
    assert.equal(entries.filter(entry => entry.native && entry.wire && entry.closeAttempts === 0).length, 64)
    nativeRows = entries.map(entry => JSON.parse(entry.native.inspectColdStatusItem()))
  } finally {
    const closeStarted = now()
    for (const entry of entries) {
      try { entry.menu?.close() } catch (error) { closeErrors.push(error) }
    }
    closeMs = now() - closeStarted
    for (const { native } of entries) if (native) {
      try { closedRows.push(JSON.parse(native.inspectColdStatusItem())) }
      catch (error) { closeErrors.push(error) }
    }
    await turn()
    if (closeErrors.length) throw new AggregateError(closeErrors, 'Cold probe teardown failed')
  }
  assert.equal(entries.length, 64)
  assert.equal(closedRows.length, 64)
  for (const [index, entry] of entries.entries()) {
    const { generation, ...snapshot } = JSON.parse(entry.wire)
    assert.match(generation, /^[0-9a-f-]{36}$/u)
    assert.deepEqual([snapshot.title, hash(JSON.stringify(snapshot))], config.expectedWires[index])
    assert.equal(entry.closeAttempts, 1)
    assert.deepEqual(closedRows[index], { closed: true, released: true })
    const row = nativeRows[index]
    assert.equal(row.title, omitTitle ? '' : snapshot.title)
    if (omitImage) assert.equal(row.image, null)
    else assert.ok(Array.isArray(row.image) && row.image.length === 3 && row.image[0] > 0 && row.image[1] > 0 && typeof row.image[2] === 'boolean')
    assert.equal(row.tooltip, snapshot.tooltip)
    assert.equal(row.closed, false)
    assert.equal(row.enabled, true)
    assert.ok(Number.isFinite(row.length) && row.length >= 24 && row.length <= 240)
    assert.deepEqual(row.rows, [['Loading…', false, false, '', false]])
    assert.ok(Number.isInteger(row.imagePosition) && Number.isInteger(row.lineBreak))
  }
  assert.deepEqual(callbacks, { click: 0, tracking: 0, open: 0, send: 0 })
  const publicationMs = published - began
  const throughFirstTickMs = publicationMs + observed.firstTickMs
  const longestGapThroughWindowMs = Math.max(throughFirstTickMs, observed.maxLaterGap?.durationMs ?? 0)
  const result = { pass, mode, publicationMs, throughFirstTickMs, longestGapThroughWindowMs, throughWindowCpuMs, observation: observed,
    closeMs, count: entries.length, matchingWires: entries.length, closed: closedRows.length, callbacks }
  for (const key of ['publicationMs', 'throughFirstTickMs', 'longestGapThroughWindowMs', 'throughWindowCpuMs', 'closeMs'])
    assert.ok(Number.isFinite(result[key]) && result[key] >= 0)
  return { result, nativeRows }
}

export async function runSavedMenuRestore(root, nativePath, nativeImage, current) {
  assert.equal(root, config.moduleRoot)
  assert.equal(process.type, 'browser')
  assert.equal(process.arch, 'arm64')
  assert.equal(process.execPath, config.executable)
  assert.equal(nativePath, config.packagedNativePath)
  assert.equal(config.expectedWires.length, 64)
  const icon = nativeImage.createFromBuffer(pinnedFile(config.icon, 65536)).resize({ width: 36, height: 36 })
  assert.equal(icon.isEmpty(), false)
  const iconPng = icon.toPNG()
  const bindings = Object.fromEntries(Object.entries(config.addons).map(([mode, pin]) => {
    pinnedFile(pin, 8 * 1024 * 1024)
    const binding = loader(pin.path)
    pinnedFile(pin, 8 * 1024 * 1024)
    assert.equal(binding.abiVersion, 6)
    assert.equal(typeof binding.create, 'function')
    return [mode, binding]
  }))
  const passes = []
  const order = config.order
  for (const [index, mode] of order.entries()) {
    assert.equal(current(), true)
    passes.push(await phase(index + 1, mode, bindings[mode], iconPng, current))
  }
  const baseline = passes[0].nativeRows
  for (const { result, nativeRows } of passes) {
    const { omitTitle, omitImage } = config.addons[result.mode]
    assert.deepEqual(nativeRows, baseline.map(row => ({
      ...row, title: omitTitle ? '' : row.title, image: omitImage ? null : row.image,
    })), `Unexpected native status fields in pass ${result.pass} (${result.mode})`)
  }
  const readbackSha256 = hash(JSON.stringify(baseline))
  assert.equal(readbackSha256, config.priorReadbacksSha256)
  for (const pin of Object.values(config.addons)) pinnedFile(pin, 8 * 1024 * 1024)
  pinnedFile(config.icon, 65536)
  return {
    restored: true, mode: 'cold-native-button-content-four-arm', metrics: passes.map(pass => pass.result),
    readbacks: { count: passes.length * 64, matchStructure: true, fieldsMatchTreatment: true, controlMatchPrior: true, sha256: readbackSha256 },
    wires: config.expectedWires, noFullRosterAuthentication: true,
  }
}