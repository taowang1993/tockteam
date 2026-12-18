"""Recompute the validation results and optionally verify the private Mac receipts."""
import argparse
import json
import math
import runpy
from pathlib import Path
from statistics import median

HERE = Path(__file__).resolve().parent
CONTROL = HERE.parent / '2026-12-18-raycast-menu-button-count'
previous = runpy.run_path(str(CONTROL / 'verify.py'))
check, sha, digest = (previous[name] for name in ('check', 'sha', 'digest'))
HEAD = 'fb0a50d52a1735b298b8db9943fcc28412c5d880'
ORDER = [8, 9, 9, 8] * 3  # Eight buttons per turn throughout. Mode 9 also times nested calls.
PATHS = ('before', 'after', 'basePath', 'memberPath', 'realpath')
FILES = ('selection', 'trust', 'stateFile', 'memberFile', 'baseFile')
BRIDGE = 'ae35325829822fcb0bbc341dabe99a795d15cc880c2df49c21985670b5e44f0c'
STAGES = ('compile', 'focused', 'package', 'copy', 'isolate', 'memory', 'sign-memory',
          'verify-memory', 'scale-checks', 'preflight', 'measurement', 'signature-after')


def observation(r, mode, groups):
    v, f, times = r['validation'], r['finishProfile'], r['samples']
    check(r['reader'] == 'joined' and r['readiness']['missingReady'] == 0 and not r['lifecycle'],
          'Expected normal restore with native background reads')
    for key in ('reads', 'joins', 'revisions'):
        check(len(v[key]) == 8 and all(x.get('jobs', 8) == 8 for x in v[key]), 'Reader groups')
    for key, a, b, begin, end in [('joins', 'startedAt', 'joinedAt', v['start'], f['start']),
                                  ('revisions', 'started', 'stopped', f['start'], f['end'])]:
        for call in v[key]:
            check(begin <= call[a] <= call[b] <= end and call[b] - call[a] == call['ms'], key)
            begin = call[b]
    check(v['end'] - v['start'] == v['ms'] and v['end'] <= r['publication']['start'], 'Validation')
    first = r['groups'][0]
    left = max(t for t in times if t <= f['start'])
    right = min(t for t in times if t >= f['end'])
    check(not any(left < t < right for t in times) and first['end'] <= right, 'Uninterrupted first group')
    # The first callback is timed from publication. The CPU baseline is sampled just after it.
    stamps = [[0, 0], *r['stamps'][1:]]
    a, b = max(zip(stamps, stamps[1:]), key=lambda pair: pair[1][0] - pair[0][0])
    check(b[0] - a[0] == r['window']['maxPostPublicationGap']['durationMs'], 'Post-update gap')
    return dict(mode=mode, restoreMs=r['wallMs'], peakMs=r['maxThroughFixedWindowMs'],
                postStartMs=a[0], postPeakMs=b[0]-a[0], postCpuMs=(b[1]-a[1])/1000,
                earlyPeakMs=r['maxThroughFirstTickMs'],
                breaks=groups['sampledBreaks'], validationMs=v['ms'], validationCpuMs=v['cpuMs'],
                firstCallbackMs=min(t for t in times if t >= v['start']) - v['start'],
                earlierCallbacks=sum(v['start'] < t < f['start'] for t in times),
                joinsMs=sum(x['ms'] for x in v['joins']), lastJoinMs=v['joins'][-1]['ms'],
                afterJoinMs=f['start'] - v['joins'][-1]['joinedAt'],
                revisionsMs=sum(x['ms'] for x in v['revisions']),
                gapMs=right-left, leadMs=f['start']-left, finishMs=f['end']-f['start'],
                finishCpuMs=r['finishCpu'], setupMs=first['start']-f['end'],
                firstMs=first['end']-first['start'], remainderMs=right-first['end'],
                opens=f['opens'], uniqueDirectories=f['uniqueDirectories'], parts=f['parts'])


def read_log(folder):
    order = ORDER
    folder = folder.resolve(strict=True)
    receipts = {}

    def read(name):
        path = folder / (name + '.json')
        receipts[name] = sha(path)
        return json.loads(path.read_text())

    target, plan = read('../target'), read('../plan')
    check(receipts['../plan'] == 'ab99d537587210963b64c68fef2f5a1323f62d742cc8077c89d009c6669530e5', 'Plan seal')
    check(plan['order'] == target['order'] == order and plan['revision'] == target['revision'] == HEAD, 'Run plan')
    check(target['diagnostics']['native'] == 'production', 'Expected production scheduling')
    wires = target['wires']
    check(len(wires) == 64 and digest(wires, True) == previous['WIRES'], 'Unexpected test menus')
    for name, expected in {**plan['receipt'], **read('../arm'), **read('../measure')}.items():
        check(sha(folder.parent / name) == expected, 'Changed test code')
    check(receipts['../measure'] == '6ff272432496a11b5f2bf3e4a81edf1e6b23a84f2ac4d0b2b6089840df980151', 'Measurement seal')
    check((folder.parent / 'scale.mjs').read_text().endswith((HERE / 'probe.mjs').read_text().rstrip() + '\n'),
          'Different meter')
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
    runs, pids = [], []
    for i, mode in enumerate(order, 1):
        trial, scene, launch, placement = (read(f'{p}-{i}') for p in ('trial', 'native', 'spawn', 'placement'))
        module = read(f'compiler-{mode}')
        check(module['count'] == mode and module['inputs'] == read('compiler-dry')['inputs']
              and module['proof']['sha256'] == scene['moduleSha256'], 'Module')
        sources = ('catalog', 'command-state', 'install', 'bundle-files', 'owned-directory')
        expected = {'user-raycast-' + k + '.ts' for k in sources} if mode == 9 else set()
        check(set(module['altered']) == expected and
              scene['versions']['electron'] == package['inspection']['electron']['version'], 'Observer')
        check(scene['sha256'] == package['bridge']['sha256'] == BRIDGE and scene['succeeded']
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
        runs.append(observation(r, mode, groups))
    retired, removed = read('retired'), read('removed')
    check(retired['retired'] and retired['normal'] == pids and len(set(pids)) == len(order), 'Processes')
    roster = summary['ownedRootReceipt']
    check(read('cleanup')['handlersUnchanged'] and roster['cleanup']['removed']
          and roster['cleanup']['verifiedIdentity'] and roster['cleanup']['verifiedContents']
          and roster['cleanup']['inventorySha256'] == fixture['sha256'], 'Fixture cleanup')
    check(all(removed[k] for k in ('verifiedIdle', 'rootRemoved', 'appRemoved', 'profileAbsent')), 'Teardown')
    for p in (folder / 'tmp', package['app'], install['app'], profile['path'], roster['path']):
        check(not Path(p).exists() and not Path(p).is_symlink(), 'Temporary files remain')
    root = Path(roster['path']) / 'catalog'
    check(len(root.parts)-1 == 13 and len(str(root).encode()) == 227, 'Catalog position')
    display = screen['display']
    check(display['scale'] == 2, 'Expected a Retina display')

    return dict(revision=HEAD, electron=package['inspection']['electron']['version'],
                displaySize=[display['width'], display['height']], bridge=BRIDGE,
                wireDigest=previous['WIRES'], fixture=fixture['totals'], runs=runs,
                recordCount=len(receipts), recordsSha256=digest(receipts, True))


def read_depth(folder):
    owner, end, removed = (json.loads((folder / name).read_text())
                           for name in ('owner.json', 'depth.end.json', 'removed.json'))
    for name in ('scale-depth.mjs', 'paths.mjs'):
        check(owner['probes'][name] == sha(folder / name) == sha(HERE / name), 'Path benchmark script')
    check(end['code'] == 0 and end['retired'] and sha(folder / 'depth.log') == end['log'], 'Path run')
    for key in ('path', 'tmp'):
        p = Path(owner[key])
        check(not p.exists() and not p.is_symlink() and removed['removed'] and removed['tmp'], 'Path teardown')
    return json.loads((folder / 'depth.log').read_text().splitlines()[-1])


def path_stats(d):
    check(d['levels'] == [7, 13] and d['lengths'] == [227, 227] and d['bridge'] == BRIDGE, 'Depth control')
    check(d['totals'] == dict(files=8516, directories=196, bytes=894886, symlinks=0), 'Compact fixture')
    rows = d['records']
    sizes = [8, 16, 32, 64]
    schedule = [(i, size, depth) for i in range(6) for size in (sizes[::-1] if i % 2 else sizes)
                for depth in ([13, 7] if i % 2 else [7, 13])]
    check([(r['round'], r['count'], r['depth']) for r in rows] == schedule, 'Alternating depth order')
    check(all(r['batches'] * 8 == r['count'] and r['ms'] > 0 and r['cpuMs'] > 0 for r in rows), 'Depth samples')
    result = {}
    for n in sizes:
        a, b = ([r['ms'] for r in rows if r['count'] == n and r['depth'] == k] for k in [7, 13])
        delta = [y-x for x, y in zip(a, b)]
        result[str(n)] = dict(shallowMs=median(a), deepMs=median(b), pairedDeltaMs=median(delta),
                              slower=sum(x > 0 for x in delta))
    return result


def summarize(data):
    live = data['live']
    check(live['revision'] == HEAD and live['bridge'] == BRIDGE and live['wireDigest'] == previous['WIRES'],
          'Product revision, bridge, or menu content')
    check(live['fixture'] == dict(files=25415, directories=329, bytes=3292041188, symlinks=0), 'Large fixture')
    runs = live['runs']
    check([r['mode'] for r in runs] == ORDER, 'Expected three alternating four-launch blocks')
    control, traced = [], []
    for r in runs:
        p = r['parts']
        check(all(math.isfinite(x) and x >= 0 for x in r.values() if isinstance(x, (float, int))), 'Timing')
        check(r['peakMs'] == max(r['postPeakMs'], r['earlyPeakMs']), 'Peak callback gap')
        check(r['breaks'] == 7 and r['earlierCallbacks'] > 0 and r['finishMs'] < r['validationMs']
              and r['finishCpuMs'] > 0 and r['peakMs'] >= r['gapMs'], 'Callback coverage')
        check(abs(sum(r[k+'Ms'] for k in ['lead', 'finish', 'setup', 'first', 'remainder']) - r['gapMs']) < 1e-5,
              'First gap split')
        check(all(t['ms'] >= 0 and t['calls'] > 0 and t['opens'] >= 0 for t in p.values()) and
              abs(sum(t['ms'] for t in p.values()) - r['finishMs']) < 1e-5, 'Exclusive timing')
        check(sum(t['opens'] for t in p.values()) == r['opens'], 'Open count')
        basic = {k: x for k, x in r.items() if k.endswith('Ms') or k == 'earlierCallbacks'}
        basic.update(finishPct=100 * r['finishMs'] / r['gapMs'])
        if r['mode'] == 8:
            check(list(p) == ['other'] and r['opens'] == r['uniqueDirectories'] == 0, 'Unexpected probe')
            control.append(basic)
            continue
        counts = dict(before=64, after=64, memberPath=64, basePath=65, realpath=257,
                      baseFile=65, memberFile=64, stateFile=64, trust=64, selection=64,
                      install=64, state=64, catalog=64, visit=64, native=8)
        check(all(p[k]['calls'] == n for k, n in counts.items()), 'Unexpected call count')
        check(r['opens'] == 4304 and r['uniqueDirectories'] == 142, 'Directory checks')
        check([p[k]['opens'] for k in PATHS] == [64*17, 64*17, 65*15, 64*16, 0], 'Path depths')
        check(p['catalog']['opens'] == 129 and p['native']['ms'] >= r['revisionsMs'], 'Admission totals')
        paths = sum(p[k]['ms'] for k in PATHS)
        files = sum(p[k]['ms'] for k in FILES)
        traced.append(dict(basic, pathMs=paths, pathPct=100*paths/r['finishMs'],
                           pathGapPct=100*paths/r['gapMs'], fileMs=files,
                           walkMs=paths-p['realpath']['ms'], realpathMs=p['realpath']['ms'],
                           nativeMs=p['native']['ms'], restMs=r['finishMs']-paths-files-p['native']['ms']))

    def summary(rows):
        return {k: median(r[k] for r in rows) for k in rows[0]}

    pair_deltas = [b['finishMs'] - a['finishMs'] for a, b in zip(control, traced)]
    return dict(control=summary(control), traced=summary(traced),
                finishGapWasPeak=sum(r['peakMs'] == r['gapMs'] for r in runs),
                pairedFinishDeltaMs=median(pair_deltas), depth=path_stats(data['depth']))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', nargs=2, type=Path, metavar=('LIVE', 'DEPTH'))
    args = parser.parse_args()
    data = json.loads((HERE / 'result.json').read_text())
    if args.run:
        checked = dict(live=read_log(args.run[0]), depth=read_depth(args.run[1]))
        check(data == checked, 'Raw receipts differ from saved data')
    print(json.dumps(summarize(data), indent=2, allow_nan=False))
