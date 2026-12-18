"""Verify all three menu restore comparisons offline or against original local logs."""
from pathlib import Path
from collections import Counter
import argparse
import hashlib
import json
import math
from statistics import median

REVISION = '0cd2d72731a8a187eb5b6ee5c1cfe0547c019d86'
SIZES = {'prefix': [0, 8, 16, 32, 64], 'saved-prefix': [1, 8, 16, 32, 64], 'paced': [4, 8, 16, 32, 64]}
WIRES = 'cc0a30398b29ba3f42ee6abc521f96f7e05396f8aea7b39aed3e7d89cbf6c4f8'


def check(value, message):
    if not value:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def digest(value, sort=False):
    raw = json.dumps(value, sort_keys=sort, separators=(',', ':')).encode()
    return hashlib.sha256(raw).hexdigest()


def balanced(order, labels):
    check(len(order) == 50, 'Incomplete experiment')
    blocks = [order[i:i+5] for i in range(0, 50, 5)]
    check(all(sorted(block) == labels for block in blocks), 'Missing size')
    check(all(Counter(column) == Counter(labels * 2) for column in zip(*blocks)), 'Position imbalance')
    pairs = Counter((a, b) for row in blocks for a, b in zip(row, row[1:]))
    check(all(pairs[a, b] == 2 for a in labels for b in labels if a != b), 'Order imbalance')


def check_window(w, stamps, duration):
    check(w['durationMs'] == duration and w['stepMs'] == 8 and len(stamps) == w['callbackCount'] + 1 >= 2,
          'Window length')
    check(stamps[0][1] == 0 and stamps[1] == [w['firstTickMs'], round(w['firstTickCpuMs'] * 1000)]
          and stamps[-1] == [w['windowElapsedMs'], round(w['windowCpuMs'] * 1000)]
          and w['windowElapsedMs'] >= duration, 'Clock endpoints')
    check(all(math.isfinite(t) and t >= 0 and type(c) is int and c >= 0 for t, c in stamps), 'Clock values')
    check(all(t <= u and c <= d for (t, c), (u, d) in zip(stamps, stamps[1:])), 'Clock reversed')
    later = max((b[0] - a[0] for a, b in zip(stamps[1:], stamps[2:])), default=0)
    check(later == (w['maxLaterGap'] or {}).get('durationMs', 0)
          and max(later, w['firstTickMs']) == w['maxPostPublicationGap']['durationMs'], 'Longest later gap')


def check_groups(r, mode):
    groups, times = r['groups'], r['samples']
    check(mode in SIZES['paced'] and len(groups) == 64 // mode, 'Group count')
    check(r['controllerSameTurn'] and r['sameTurn'] == (mode == 64), 'Controller handoff')
    check(len(times) >= 2 and all(math.isfinite(t) for t in times)
          and all(a <= b for a, b in zip(times, times[1:])), 'Sample order')
    gap = r['longestThroughFirstTick']
    a, b = max(zip(times, times[1:]), key=lambda pair: pair[1] - pair[0])
    check([a, b] == [gap['startMs'], gap['endMs']] and b - a == r['maxThroughFirstTickMs'], 'Replay samples')
    for i, g in enumerate(groups):
        check(g['first'] == i * mode and g['size'] == mode and math.isfinite(g['cpuMs']) and g['cpuMs'] >= 0,
              'Group coverage')
        check(times[0] <= g['start'] <= g['end'] <= times[-1], 'Group bounds')
        check(not any(g['start'] < t < g['end'] for t in times), 'Interrupted group')
    check(groups[0]['start'] >= r['publication']['start']
          and groups[-1]['start'] <= r['publication']['end'] <= groups[-1]['end'], 'Last update')
    breaks = [(g['end'], h['start']) for g, h in zip(groups, groups[1:])]
    check(all(x < y for x, y in breaks), 'Overlapping groups')
    return dict(groupCpuMs=sum(g['cpuMs'] for g in groups), groupMs=sum(g['end'] - g['start'] for g in groups),
                betweenMs=sum(y - x for x, y in breaks),
                sampledBreaks=sum(any(x <= t <= y for t in times) for x, y in breaks))


def metrics(scene, i, mode, wires, variant):
    r = scene['result']
    total = mode if variant == 'saved-prefix' else 64
    # A singleton is read in process without starting a native batch.
    groups = total // 8
    reader = 'single' if total == 1 else 'joined'
    check(scene['succeeded'] and scene['appProfileHadNoInstallationMarkers'], 'Scene failed')
    check(r['restored'] and r['reader'] == reader and r['count'] == total, 'Restore failed')
    check(len(r['discovery']) == 8 and all(d['jobs'] == d['verified'] == 8 and d['readyCalls'] >= 1
                                          for d in r['discovery']), 'Discovery order')
    check(r['readiness']['missingReady'] == 0 and r['readiness']['readyCalls'] >= groups, 'Readiness')
    check(all(len(r['validation'][k]) == groups for k in ['reads', 'joins', 'revisions']), 'Final validation')
    check(all(x['jobs'] == 8 for k in ('reads', 'revisions') for x in r['validation'][k]), 'Job sizes')
    check([j['group'] for j in r['validation']['joins']] == list(range(1, groups + 1)), 'Batch order')
    check(r['callbacks'] == dict(clicks=0, tracking=0, open=0, send=0), 'Menu interaction')
    check([a['stage'] for a in r['resources']] == ['before-restore', 'before-native-create', 'after-teardown']
          and all(a['passed'] for a in r['resources']), 'Resource check')
    check(len(r['memoryEstimates']) == 3 + len(r['admission']['records'])
          and all(s['pressureLevel'] == 1 for s in r['memoryEstimates']), 'Memory pressure')
    check([(b['title'], b['wireSha256']) for b in r['buttons']] == list(wires.items())[:total], 'Menu order or content')
    check(all(b['closeAttempts'] == 1 for b in r['buttons']), 'Close attempts')
    check(r['requested'] == mode, 'Wrong size')
    for pos, button in enumerate(r['buttons']):
        live = variant == 'paced' or pos < mode
        check(button['native'] is live and button['nativeUpdates'] == button['nativeCloses'] == int(live),
              'Native button lifecycle')
    w, settle = r['window'], r['settling']
    check_window(w, r['stamps'], 500)
    check_window(settle, r['settlingStamps'], 1000)
    check(w['durationMs'] == 500 and w['stepMs'] == 8 and w['windowElapsedMs'] >= 500, 'Observation length')
    pub, first = r['publication']['ms'], w['firstTickMs']
    later = (w['maxLaterGap'] or {}).get('durationMs', 0)
    check(max(first, later) == w['maxPostPublicationGap']['durationMs'], 'Sampling error')
    check(r['maxThroughFixedWindowMs'] == max(r['maxThroughFirstTickMs'], first, later), 'Full gap')
    pacing = {}
    if variant == 'paced':
        pacing = check_groups(r, mode)
    else:
        check(r['sameTurn'], 'Publication was interrupted')
    publication, validation = r['publication'], r['validation']
    gap = r['longestThroughFirstTick']
    check(abs(gap['endMs'] - gap['startMs'] - r['maxThroughFirstTickMs']) < 1e-5, 'Gap bounds')
    for phase in (publication, validation):
        check(abs(phase['end'] - phase['start'] - phase['ms']) < 1e-5, 'Phase bounds')
    check(validation['end'] <= publication['start'], 'Phase order')
    before = publication['start'] - gap['startMs']
    trailing = gap['endMs'] - publication['end'] - first
    overlap = max(0, min(gap['endMs'], validation['end']) - max(gap['startMs'], validation['start']))
    gap_start = (w['maxLaterGap'] or {}).get('startMs', first)
    check(first <= gap_start <= gap_start + later <= w['windowElapsedMs'] + 1e-5, 'Later gap')
    entry = dict(trial=i, mode=mode, closed=len(r['buttons']), wallMs=r['wallMs'],
                 longestPauseMs=r['maxThroughFixedWindowMs'], validationMs=validation['ms'],
                 publicationMs=pub, firstTickMs=first, windowCpuMs=w['windowCpuMs'],
                 laterGapMs=later, closeMs=r['closeLoopMs'])
    details = dict(beforeMs=before, validationInPauseMs=overlap, observerOffsetMs=trailing,
                   throughFirstMs=r['maxThroughFirstTickMs'], publicationCpuMs=publication['cpuMs'],
                   constructorMs=sum(b['constructorMs'] for b in r['buttons']),
                   updateMs=sum(b['updateMs'] for b in r['buttons']),
                   firstTickCpuMs=w['firstTickCpuMs'], laterCpuMs=w['windowCpuMs'] - w['firstTickCpuMs'],
                   windowElapsedMs=w['windowElapsedMs'], laterStartMs=gap_start, callbacks=w['callbackCount'])
    entry.update(settlingCpuMs=settle['windowCpuMs'], settlingGapMs=settle['maxPostPublicationGap']['durationMs'])
    details.update(nativeUpdateMs=sum(b['updateMs'] for b in r['buttons'] if b['native']),
                   sessionCpuMs=publication['cpuMs'] + w['windowCpuMs'],
                   combinedCpuMs=publication['cpuMs'] + w['windowCpuMs'] + settle['windowCpuMs'],
                   settlingElapsedMs=settle['windowElapsedMs'])
    return entry, {**details, **pacing}


def load_local(folder):
    folder = folder.resolve(strict=True)
    hashes = {}

    def read(name):
        path = folder / (name + '.json')
        hashes[name] = sha(path)
        return json.loads(path.read_text())

    def stage(name):
        receipt = read(name + '.end')
        check(receipt['code'] == 0 and receipt['retired'] and sha(folder / (name + '.log')) == receipt['log'], name)

    target = read('../target')
    plan = read('../plan')
    variant = target['diagnostics']['native']
    labels, order = SIZES[variant], target['order']
    balanced(order, labels)
    check(plan['diagnostics'] == target['diagnostics'] and target['diagnostics']['labels'] == labels, 'Design')
    check(plan['revision'] == REVISION and order == plan['order'] and target['runs'] == 50 and target['revision'] == REVISION, 'Run plan')
    wires = target['wires']
    check(len(wires) == 64 and digest(wires, True) == WIRES, 'Menu payloads')
    for name, expected in {**plan['receipt'], **read('../arm'), **read('../measure')}.items():
        check(sha(folder.parent / name) == expected, 'Changed check script')
    check(len(read('built')) == 208 and hashes['built'] ==
          '601dfdf4d2fb34841f31a9c964a4d2dc67339a6bec6d542ffddc099c7fc76577', 'Compiled files')
    package, installed = read('verified-package'), read('verified')
    check(package['signatureVerified'] and package['adHoc'] and package['homePreserved']
          and package['revision'] == REVISION and not package['published'], 'Package identity')
    check(installed['detached'] and installed['source'] == package['bundle'], 'Installation')
    modules = {n: read(f'compiler-{n}') for n in labels}
    check(len({m['proof']['sha256'] for m in modules.values()}) == len(labels), 'Distinct compiled settings')
    for n, m in modules.items():
        check(m['count'] == n and m['inputs'] == modules[labels[0]]['inputs']
              and m['memory']['sha256'] == read('memory-proof')['sha256'], 'Changed module inputs')
    for name in ['compile', 'focused', 'package', 'copy', 'isolate', 'memory', 'sign-memory', 'verify-memory',
                 'scale-checks', 'preflight', 'measurement', 'signature-after']:
        stage(name)
    pre = read('preflight')
    check(pre['signature'] == 'adhoc' and pre['isolated'] and pre['ready'], 'Preflight')
    screen = pre['screen']
    check(not screen['screen']['mirrored'] and screen['display']['id'] != screen['primaryId'], 'Display')
    for name, count in [('focused', 116), ('scale-checks', 6 if variant == 'paced' else 4)]:
        lines = (folder / (name + '.log')).read_text().splitlines()
        check({f'# pass {count}', '# fail 0', '# skipped 0', '# cancelled 0'}.issubset(lines), name)
    pids, runs = [], []
    result = read('measurement')
    check(result['runs'] == len(result['results']) == 50 and result['allNormalExits']
          and result['revision'] == REVISION, 'Measurement')
    check(result == json.loads((folder / 'measurement.log').read_text().splitlines()[-1]), 'Log mismatch')
    fixture = read('fixture')
    totals = dict(files=25415, directories=329, bytes=3292041188, symlinks=0)
    check(fixture['totals'] == totals == result['fixture'], 'Fixture')
    seal, previous, sizes = fixture['sha256'], 64, {64: totals['bytes']}
    started = ended = ''
    for i, mode in enumerate(order, 1):
        if variant == 'saved-prefix':
            current = read(f'selection-{i}')
            check(current['active'] == mode and current['changed'] == abs(mode - previous), 'Active menus')
            size = current['totals']['bytes']
            check(sizes.setdefault(mode, size) == size and current['totals'] == {**totals, 'bytes': size},
                  'Fixture size')
            check((mode == previous) == (seal == current['sha256']), 'Menu inventory')
            seal, previous = current['sha256'], mode
        trial, scene, launch = (read(f'{prefix}-{i}') for prefix in ('trial', 'native', 'spawn'))
        check(trial['mode'] == mode and trial['complete'] and trial['retired'] and trial['homePreserved']
              and trial['exit'] == dict(code=0, signal=None) and not trial['mainFault']
              and not trial['extensionChildObserved'], 'Launch or exit')
        check(launch['pid'] == trial['pid'] == scene['pid'] and launch['firstArg'] == '--use-mock-keychain',
              'Process identity')
        check(scene['sha256'] == package['bridge']['sha256']
              and scene['moduleSha256'] == modules[mode]['proof']['sha256'], 'Module identity')
        check(trial['screen'] == screen and trial['before']['focusedWindowCount'] == 0
              and trial['after']['focusedWindowCount'] == 0, 'Placement or focus')
        check(trial['placement']['armedBeforeWindows'] and trial['placement']['windows']
              and all(not w['focusable'] and w['displayId'] == screen['display']['id']
                      for w in trial['placement']['windows']), 'Test window')
        placed = trial['placement']
        closed = read(f'placement-{i}')
        check(closed == {**placed, 'windows': [{**w, 'closed': True} for w in placed['windows']]},
              'Window did not close')
        check(all(not w['visibleBeforePlacement'] and w['firstShow']['displayId'] == w['displayId']
                  and w['showAttempt']['method'] == 'showInactive' for w in closed['windows']), 'Initial placement')
        check(trial['extendedDisplayRequired'] and trial['samples']
              and all(s['ok'] and s['pressureLevel'] == 1 for s in trial['samples']), 'Launch checks')
        check(trial['trial'] == launch['trial'] == i and scene['arch'] == 'arm64'
              and scene['platform'] == 'darwin' and scene['versions']['electron'] == '42.3.0', 'Runtime')
        check(launch['profile'] == read('profile')['path'] and ended <= trial['started'] < trial['ended'], 'Launch')
        started = started or trial['started']
        ended = trial['ended']
        pids.append(scene['pid'])
        entry, details = metrics(scene, i, mode, wires, variant)
        check(result['results'][i - 1] == entry, 'Trial measurements disagree')
        runs.append({**entry, **details})
    check([sizes[k] for k in sorted(sizes)] == sorted(set(sizes.values())), 'Selection sizes')
    retired = read('retired')
    check(retired['retired'] and retired['normal'] == pids and len(set(pids)) == 50, 'Processes')
    roster = result['ownedRootReceipt']
    check(read('cleanup')['handlersUnchanged'] and roster['cleanup']['removed']
          and roster['cleanup']['verifiedIdentity'], 'Cleanup')
    check(roster['cleanup']['verifiedContents'] and roster['cleanup']['inventorySha256'] == seal, 'Final inventory')
    removed = read('removed')
    check(all(removed[k] for k in ('verifiedIdle', 'rootRemoved', 'appRemoved', 'profileAbsent')), 'Teardown')
    for path in [folder / 'tmp', installed['app'], read('profile')['path'], roster['path']]:
        check(not Path(path).exists() and not Path(path).is_symlink(), 'Temporary output remains')
    return dict(revision=REVISION, bridge=package['bridge']['sha256'], archive=package['archive']['sha256'],
                variant=variant, started=started, ended=ended, display=screen['display']['name'],
                displaySize=[screen['display'][key] for key in ('width', 'height')], electron='42.3.0',
                wireDigest=WIRES, fixture=result['fixture'], runs=runs, recordCount=len(hashes),
                recordsSha256=digest(hashes, True), summary=summarize(variant, runs))



FIELDS = ('longestPauseMs', 'publicationMs', 'firstTickMs', 'laterGapMs', 'windowCpuMs',
          'settlingCpuMs', 'settlingGapMs', 'validationInPauseMs', 'wallMs', 'sessionCpuMs', 'combinedCpuMs')


def summarize(variant, runs):
    labels = SIZES[variant]
    balanced([r['mode'] for r in runs], labels)
    for i, r in enumerate(runs, 1):
        check(r['trial'] == i and all(math.isfinite(r[k]) and r[k] >= 0 for k in FIELDS), 'Invalid trial')
        check(r['closed'] == (r['mode'] if variant == 'saved-prefix' else 64), 'Controller count')
        check(r['longestPauseMs'] == max(r['throughFirstMs'], r['firstTickMs'], r['laterGapMs']), 'Peak')
        check(r['sessionCpuMs'] == r['publicationCpuMs'] + r['windowCpuMs'] and
              r['combinedCpuMs'] == r['sessionCpuMs'] + r['settlingCpuMs'], 'CPU totals')
        check(r['windowElapsedMs'] >= 500 and r['settlingElapsedMs'] >= 1000 and
              r['validationInPauseMs'] <= min(r['throughFirstMs'], r['validationMs']) + 1e-5, 'Timing bounds')
        if variant == 'paced':
            check(r['sampledBreaks'] == 64 // r['mode'] - 1, 'Missing callback between groups')
    summary, paired = {}, {}
    for n in labels:
        rows = [t for t in runs if t['mode'] == n]
        peaks = [t['longestPauseMs'] for t in rows]
        summary[str(n)] = {k: round(median(t[k] for t in rows), 3) for k in FIELDS}
        summary[str(n)].update(low=min(peaks), high=max(peaks))
    blocks = [{t['mode']: t for t in runs[i:i+5]} for i in range(0, 50, 5)]
    for a, b in [*zip(labels, labels[1:]), *((x, 64) for x in labels[:-2])]:
        stats = {}
        for k in ('longestPauseMs', 'wallMs', 'sessionCpuMs', 'combinedCpuMs'):
            deltas = [block[b][k] - block[a][k] for block in blocks]
            stats[k] = dict(median=round(median(deltas), 3), positive=sum(d > 0 for d in deltas))
        paired[f'{b}-{a}'] = stats
    return dict(median=summary, paired=paired)


def verify(studies):
    check([d['variant'] for d in studies] == list(SIZES), 'Comparison order')
    check(all(x['ended'] < y['started'] for x, y in zip(studies, studies[1:])), 'Overlapping studies')
    for key in ('bridge', 'archive', 'fixture', 'display', 'displaySize', 'electron'):
        check(all(d[key] == studies[0][key] for d in studies), f'Different {key}')
    for d in studies:
        check(d['revision'] == REVISION and d['wireDigest'] == WIRES and d['started'] < d['ended'], 'Identity')
        check(d['summary'] == summarize(d['variant'], d['runs']), 'Incorrect summary')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', type=Path, action='append', default=[], help='Local directory of a completed study')
    args = parser.parse_args()
    path = Path(__file__).with_name('result.json')
    check(sha(path) == '0a016ea22c887a60dee848d453de808f1018f0e0d1c6a5d8e55477699b9de9fc', 'Changed evidence')
    studies = json.loads(path.read_text())['studies']
    verify(studies)
    for folder in args.run:
        check(load_local(folder) in studies, 'Original logs differ')
    print(f'150 launches verified across three studies. Original log sets compared: {len(args.run)}.')
