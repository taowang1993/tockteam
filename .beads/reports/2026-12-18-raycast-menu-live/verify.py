"""Replay the saved-menu measurements, optionally checking the original Mac logs."""
import argparse
import json
import math
import runpy
import struct
from pathlib import Path
from statistics import median

HERE = Path(__file__).resolve().parent
CONTROL = HERE.parent / '2026-12-18-raycast-menu-button-count'
previous = runpy.run_path(str(CONTROL / 'verify.py'))
check, sha, digest = (previous[name] for name in ('check', 'sha', 'digest'))
HEAD = 'fb0a50d52a1735b298b8db9943fcc28412c5d880'
ORDER = [8] * 7 + [80, 81, 82]  # Extra checks after timing on the last three launches.
STAGES = ('compile', 'focused', 'package', 'copy', 'isolate', 'memory', 'sign-memory',
          'verify-memory', 'scale-checks', 'preflight', 'measurement', 'signature-after')


PHOTOS = ['full', 'eight'] + [f'batch-{i}' for i in range(2, 9)]


def photo_receipts(folder, read, wires, pid, screen):
    base = read('shot-base')
    check(base['pid'] == pid and base['rect'][2:] == [screen['width'], screen['height']], 'Wrong screen')
    old = set(base['ids'])
    shots = []
    for index, key in enumerate(PHOTOS):
        marker, shot = read('visual-' + key), read('shot-' + key)
        titles = list(wires) if not index else list(wires)[8 * (index-1):8 * index]
        check(marker['titles'] == titles, 'Wrong visual sample')
        check(shot['pid'] == marker['pid'] == read('taken-' + key)['pid'] == pid, 'Capture process')
        check(shot['rect'] == base['rect'] and shot['kind'] == key and not old.intersection(shot['ids']),
              'Unrelated menu item')
        if index > 1:
            status = read('checked-' + key)
            check(status['pid'] == pid and status['completed'] and status['delivered'] == status['closes'] == 8
                  and status['titles'] == titles and status['atReturn'] == 0, 'Group teardown')
        x, y, w, _ = base['rect']
        boxes = [b for b, _ in shot['windows']]
        check(shot['ids'] == [i for _, i in shot['windows']] and len(set(shot['ids'])) == len(boxes), 'Windows')
        for left, top, width, height in boxes:
            check(x <= left and left+width <= x+w and top == y and 165 <= width <= 190 and 20 <= height <= 40,
                  'Menu bounds')
        # A single screenshot may cover adjacent test items. No intervening desktop area is allowed.
        regions = shot['regions']
        if len(regions) == 1 and len(boxes) > 1:
            check(all(a[0]+a[2] == b[0] and a[3] == b[3] for a, b in zip(boxes, boxes[1:])), 'Disjoint crop')
            check(regions == [[boxes[0][0], y, sum(b[2] for b in boxes), boxes[0][3]]], 'Joint crop')
        else:
            check(regions == boxes, 'Unexpected crop')
        files = []
        check(shot['files'] == [f'menu-{key}-{j}.png' for j in range(len(regions))], 'Capture names')
        for file, (_, _, width, height) in zip(shot['files'], regions):
            path = folder / file
            verify_png(path, width * 2, height * 2)
            files.append(dict(name=file, width=width * 2, height=height * 2, sha256=sha(path)))
        shots.append(dict(key=key, count=len(titles), visible=len(boxes), files=files))
    end = read('shot-closed')
    check(end['pid'] == read('visual-closed')['pid'] == read('taken-closed')['pid'] == pid and end['gone']
          and not end['ids'] and not read('visual-closed')['titles'], 'Test items remained visible')
    return shots


def verify_png(path, width, height):
    check(not path.is_symlink(), 'Unexpected link')
    with path.open('rb') as f:
        header = f.read(24)
    check(header[:8] == b'\x89PNG\r\n\x1a\n' and header[12:16] == b'IHDR'
          and struct.unpack('>II', header[16:24]) == (width, height), 'Screenshot geometry')


def read_log(folder, visual=False):
    order = [80] if visual else ORDER
    folder = folder.resolve(strict=True)
    receipts = {}

    def read(name):
        path = folder / (name + '.json')
        receipts[name] = sha(path)
        return json.loads(path.read_text())

    target, plan = read('../target'), read('../plan')
    check(plan['order'] == target['order'] == order and plan['revision'] == target['revision'] == HEAD, 'Run plan')
    check(target['diagnostics']['native'] == 'production', 'Expected production scheduling')
    wires = target['wires']
    check(len(wires) == 64 and digest(wires, True) == previous['WIRES'], 'Unexpected test menus')
    for name, expected in {**plan['receipt'], **read('../arm'), **read('../measure')}.items():
        check(sha(folder.parent / name) == expected, 'Changed test code')
    for stage in STAGES:
        r = read(stage + '.end')
        check(r['code'] == 0 and r['retired'] and sha(folder / (stage + '.log')) == r['log'], stage)
    for name, count in [('focused', 131), ('scale-checks', 6)]:
        lines = (folder / (name + '.log')).read_text().splitlines()
        check({f'# pass {count}', '# fail 0', '# skipped 0', '# cancelled 0'} <= set(lines), name)
    package, install, profile = read('verified-package'), read('verified'), read('profile')
    check(package['revision'] == HEAD and package['signatureVerified'] and package['adHoc']
          and package['homePreserved'] and not package['published'], 'Package')
    check(install['detached'] and install['source'] == package['bundle'], 'Temporary app')
    check(len(read('built')) == 208 and receipts['built'] ==
          '142b8e7dc2f6c8988b821e1a0ba7b98917661209b1084bdef15acedac1d5a224', 'Compiled outputs')
    pre = read('preflight')
    screen = pre['screen']
    check(pre['isolated'] and pre['ready'] and not screen['screen']['mirrored']
          and screen['display']['id'] != screen['primaryId'], 'Extended display')
    summary, fixture = read('measurement'), read('fixture')
    check(summary == json.loads((folder / 'measurement.log').read_text().splitlines()[-1]), 'Run summary')
    check(summary['revision'] == HEAD and summary['allNormalExits'] and summary['fixture'] == fixture['totals']
          and summary['runs'] == len(summary['results']) == len(order), 'Run count')
    runs, pids, extras = [], [], []
    for i, mode in enumerate(order, 1):
        trial, scene, launch, placement = (read(f'{p}-{i}') for p in ('trial', 'native', 'spawn', 'placement'))
        module = read(f'compiler-{mode}')
        check(module['count'] == mode and module['inputs'] == read('compiler-dry')['inputs']
              and module['proof']['sha256'] == scene['moduleSha256'], 'Module')
        check(scene['sha256'] == package['bridge']['sha256'] and scene['succeeded']
              and scene['appProfileHadNoInstallationMarkers'], 'Native bridge')
        check(launch['pid'] == trial['pid'] == scene['pid'] and launch['firstArg'] == '--use-mock-keychain'
              and trial['homePreserved'] and launch['profile'] == profile['path'], 'Process')
        pids.append(scene['pid'])
        check(trial['mode'] == mode and trial['complete'] and trial['retired'] and not trial['mainFault']
              and not trial['extensionChildObserved'] and trial['exit'] == dict(code=0, signal=None), 'Exit')
        check(trial['screen'] == screen and trial['extendedDisplayRequired'] and trial['before']['focusedWindowCount']
              == trial['after']['focusedWindowCount'] == 0, 'Unexpected focus or display')
        check(placement['armedBeforeWindows'] and placement['windows'] and all(
            w['closed'] and not w['focusable'] and not w['visibleBeforePlacement']
            and w['firstShow']['displayId'] == w['displayId'] == screen['display']['id']
            for w in placement['windows']), 'Window placement')
        r = scene['result']
        check(r['requested'] == mode and r['restored'] and r['count'] == 64, 'Restore')
        check(len(r['discovery']) == 8 and all(d['jobs'] == d['verified'] == 8 for d in r['discovery'])
              and [j['group'] for j in r['validation']['joins']] == list(range(1, 9)), 'Batch order')
        check(all(x['passed'] for x in r['resources']) and all(x['pressureLevel'] == 1
              for x in r['memoryEstimates']), 'Resource checks')
        check(r['callbacks'] == dict(clicks=0, tracking=0, open=0, send=0), 'Interaction')
        check([(b['title'], b['wireSha256']) for b in r['buttons']] == list(wires.items()), 'Menu content or order')
        check(all(b['native'] and b['closeAttempts'] == b['nativeUpdates'] == b['nativeCloses'] == 1
                  for b in r['buttons']), 'Native lifecycle')
        for window, stamps, length in [('window', 'stamps', 500), ('settling', 'settlingStamps', 1000)]:
            previous['check_window'](r[window], r[stamps], length)
        groups = previous['check_groups'](r, 8)
        peak = max(r['maxThroughFirstTickMs'], r['window']['maxPostPublicationGap']['durationMs'])
        check(peak == r['maxThroughFixedWindowMs'] == summary['results'][i - 1]['longestPauseMs'], 'Pause')
        check(r['wallMs'] == summary['results'][i - 1]['wallMs'], 'Restore time')
        runs.append(dict(trial=i, peakMs=peak, restoreMs=r['wallMs'], breaks=groups['sampledBreaks'],
                         laterPeakMs=r['settling']['maxPostPublicationGap']['durationMs'],
                         closed=len(r['buttons']), groupSizes=[g['size'] for g in r['groups']]))
        gap, validation, show = r['longestThroughFirstTick'], r['validation'], r['publication']
        overlap = max(0, min(gap['endMs'], validation['end']) - max(gap['startMs'], validation['start']))
        check(r['reader'] == 'joined' and r['readiness']['missingReady'] == 0
              and all(x['jobs'] == 8 for field in ('reads', 'revisions') for x in validation[field]),
              'Native validation')
        check(0 <= overlap <= peak + 1e-5 and validation['end'] <= show['start']
              and abs(show['end'] - show['start'] - show['ms']) < 1e-5, 'Validation or update order')
        check(scene['versions']['electron'] == package['inspection']['electron']['version'], 'Electron build')
        touched = [i + 1 for i, group in enumerate(r['groups'])
                   if gap['startMs'] <= group['start'] and group['end'] <= gap['endMs']]
        runs[-1].update(groupsInPeak=touched, validationMs=validation['ms'], validationOverlapMs=overlap,
                        updateSpanMs=show['ms'], nativeUpdateMs=sum(b['updateMs'] for b in r['buttons']),
                        earlyPeakMs=r['maxThroughFirstTickMs'], postUpdatePeakMs=r['window']['maxPostPublicationGap']['durationMs'],
                        sessionCpuMs=show['cpuMs'] + r['window']['windowCpuMs'],
                        combinedCpuMs=show['cpuMs'] + r['window']['windowCpuMs'] + r['settling']['windowCpuMs'],
                        betweenGroupsMs=groups['betweenMs'], groupTimesMs=[g['end']-g['start'] for g in r['groups']])
        for event in r['lifecycle']:
            extras.append(event)
    if not visual:
        quit_event = read('quit-observed')
        check(quit_event['pid'] == pids[-1] and read('quit-ready')['delivered'] == 8, 'Quit ownership')
        extras.append(quit_event)
    events = []
    for event in extras:
        expected = list(wires)[:event['delivered']]
        if event['kind'] == 'live':
            expected[8] = 'Updated Menu'
        if event['kind'] == 'supersede':
            expected = list(wires)[:8] + list(wires)
        check(event['titles'] == expected, 'Stale or duplicated button')
        events.append({k: v for k, v in event.items() if k not in ('pid', 'titles')})
    retired, removed = read('retired'), read('removed')
    check(retired['retired'] and retired['normal'] == pids and len(set(pids)) == len(order), 'Processes')
    roster = summary['ownedRootReceipt']
    check(read('cleanup')['handlersUnchanged'] and roster['cleanup']['removed']
          and roster['cleanup']['verifiedIdentity'] and roster['cleanup']['verifiedContents']
          and roster['cleanup']['inventorySha256'] == fixture['sha256'], 'Fixture cleanup')
    check(all(removed[k] for k in ('verifiedIdle', 'rootRemoved', 'appRemoved', 'profileAbsent')), 'Teardown')
    for p in (folder / 'tmp', package['app'], install['app'], profile['path'], roster['path']):
        check(not Path(p).exists() and not Path(p).is_symlink(), 'Temporary files remain')
    display = screen['display']
    check(display['scale'] == 2, 'Expected a Retina display')
    if visual:
        shots = photo_receipts(folder, read, wires, pids[0], display)
    else:
        shots = []
        for key in PHOTOS:
            check("no attribute 'string_at'" in read('shot-failed-' + key)['diagnostic'],
                  'Unexpected original screenshot failure')
        check(not list(folder.glob('menu-*.png')), 'Do not use images from the timed set')
    return dict(revision=HEAD, shots=shots, electron=package['inspection']['electron']['version'],
                displaySize=[display['width'], display['height']],
                bridge=package['bridge']['sha256'], archive=package['archive']['sha256'],
                wireDigest=previous['WIRES'], fixture=fixture['totals'], runs=runs, events=events,
                recordCount=len(receipts), recordsSha256=digest(receipts, True))


def combine(timed, replay):
    check(all(timed[k] == replay[k] for k in ('revision', 'bridge', 'electron', 'wireDigest', 'displaySize',
                                             'fixture')), 'Different screenshot build or workload')
    check(len(replay['runs']) == 1 and replay['runs'][0]['closed'] == 64
          and replay['runs'][0]['groupSizes'] == [8]*8, 'Separate screenshot launch')
    return {**timed, 'shots': replay['shots'],
            'visualReplay': {k: replay[k] for k in ('archive', 'recordCount', 'recordsSha256')}}


def verify(result, images=HERE):
    control = json.loads((CONTROL / 'result.json').read_text())['studies']
    check(result['revision'] == HEAD and all(result[k] == control[0][k]
          for k in ('wireDigest', 'bridge', 'fixture')), 'Different build or fixture')
    rows = result['runs']
    check([r['trial'] for r in rows] == list(range(1, 11)), 'Missing trial')
    for row in rows:
        check(row['closed'] == 64 and row['groupSizes'] == [8] * 8 and row['breaks'] in range(8), 'Menu groups')
        check(all(math.isfinite(row[k]) and row[k] > 0 for k in ('peakMs', 'restoreMs', 'laterPeakMs')), 'Time')
    events = result['events']
    check([v['kind'] for v in events] == ['eight', 'live', 'cancel', 'close', 'supersede', 'quit'], 'Extra checks')
    for v in events:
        k = v['kind']
        done = k in ('eight', 'live')
        check(v['hit'] == 8 and v['completed'] is done and v['closes'] == {'eight': 8, 'supersede': 128}.get(k, 64)
              and v['atReturn'] == (0 if done else 64), 'Cancellation or cleanup')
        if k == 'supersede':
            check(v['replacementFinished'] and v['delivered'] == 72, 'Replacement restore lost a button')
        elif k == 'quit':
            check(v['quitAt'] == v['delivered'] and v['quitAt'] in range(8, 64, 8), 'Quit while restoring')
        else:
            check(v['delivered'] == (64 if k == 'live' else 8), 'Unexpected publication')
    check([p['key'] for p in result['shots']] == PHOTOS, 'Missing visual sample')
    for i, shot in enumerate(result['shots']):
        check(shot['count'] == (8 if i else 64) and 0 < shot['visible'] <= shot['count']
              and 0 < len(shot['files']) <= shot['visible'], 'Empty visual sample')
        for j, item in enumerate(shot['files']):
            check(item['name'] == f"menu-{shot['key']}-{j}.png", 'Unexpected file name')
            path = images / item['name']
            verify_png(path, item['width'], item['height'])
            check(sha(path) == item['sha256'], 'Screenshot changed')
    for row in rows:
        check(len(row['groupTimesMs']) == 8 and min(row['groupTimesMs']) > 0
              and sum(row['groupTimesMs']) + row['betweenGroupsMs'] <= row['updateSpanMs'] + 1e-4
              and row['peakMs'] == max(row['earlyPeakMs'], row['postUpdatePeakMs'])
              and row['validationOverlapMs'] <= row['earlyPeakMs']
              and row['combinedCpuMs'] >= row['sessionCpuMs'] > 0, 'Timing bounds')
    check(all(row['groupsInPeak'] == [1] and row['validationOverlapMs'] > 0 for row in rows[:9])
          and rows[9]['groupsInPeak'] == [7] and rows[9]['validationOverlapMs'] == 0, 'Peak attribution')
    check(sum(row['breaks'] for row in rows) == 70, 'Missing callback between groups')
    check(events[-1]['quitAt'] == 8, 'Shutdown did not stop after the first group')
    check(all(row['earlyPeakMs'] > row['postUpdatePeakMs'] for row in rows), 'Later pause changed attribution')
    reference, = [study for study in control if study['variant'] == 'paced']
    check(all(result[k] == reference[k] for k in ('displaySize', 'electron', 'wireDigest', 'bridge', 'fixture')),
          'Different comparison conditions')
    baseline = [t for t in reference['runs'] if t['mode'] == 64]
    check(len(baseline) == 10, 'Missing prior control launches')
    return dict(peakMs=median(r['peakMs'] for r in rows), restoreMs=median(r['restoreMs'] for r in rows),
                priorPeakMs=median(r['longestPauseMs'] for r in baseline),
                priorRestoreMs=median(r['wallMs'] for r in baseline),
                sampledBreaks=sum(r['breaks'] for r in rows), buttons=sum(r['closed'] for r in rows),
                screenshots=sum(len(p['files']) for p in result['shots']))


def check_review(result):
    info = json.loads((HERE / 'review.json').read_text())
    png = HERE / 'menu-restore.png'
    verify_png(png, 3024, 1898)
    check(info['events'] == [] and info['retired'] and info['pixels'] == [3024, 1898]
          and info['route'] == 'menu-restore.html' and sha(png) == info['sha256']
          and sha(HERE / 'menu-restore.html') == info['htmlSha256'], 'Review page or preview changed')
    images = [file['name'] for shot in result['shots'] for file in shot['files']]
    check(info['state'] == [1512, 949, 2, 949, 'dark', None, '64-Item Menu Restore · TockLauncher', len(images), True],
          'Page state')
    check(info['layouts'][0]['source'] == images and info['layouts'][0]['rows'] == 9, 'Screenshot order')
    check([layout['width'] for layout in info['layouts']] == [1512, 1024, 390] and all(
        layout['noOverflow'] and layout['nonOverlapping'] and layout['inBounds'] for layout in info['layouts']),
        'Review layout')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--run', type=Path, nargs=2, metavar=('TIMED', 'VISUAL'))
    args = parser.parse_args()
    result = json.loads((HERE / 'result.json').read_text())
    if args.run:
        check(result == combine(read_log(args.run[0]), read_log(args.run[1], visual=True)),
              'Original logs differ from the saved results')
    check_review(result)
    print(json.dumps(verify(result), indent=2))
