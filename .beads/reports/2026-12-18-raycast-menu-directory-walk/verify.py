"""Recompute the validation results and optionally verify the private Mac receipts."""
import argparse
import json
import math
import runpy
from pathlib import Path
from statistics import median

HERE = Path(__file__).resolve().parent
profile = runpy.run_path(str(HERE.parent / '2026-12-18-raycast-menu-validation' / 'verify.py'))
previous = profile['previous']
check, sha, digest = (previous[name] for name in ('check', 'sha', 'digest'))
HEAD = '099348e7b7957756520d8c49b429f446499520fc'
ORDER = [8, 9, 9, 8] * 4  # Eight buttons per turn throughout. Mode 9 uses the native directory operation.
BRIDGE = 'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e'
STAGES = ('compile', 'focused', 'package', 'copy', 'isolate', 'memory', 'sign-memory',
          'verify-memory', 'scale-checks', 'preflight', 'measurement', 'signature-after')


def observation(r, mode, groups):
    row = profile['observation'](r, mode, groups)
    check(list(row.pop('parts')) == ['other'] and row.pop('opens') == row.pop('uniqueDirectories') == 0,
          'Unexpected source probes')
    publication = r['publication']
    check(publication['end'] - publication['start'] == publication['ms'], 'Publication interval')
    combined = row['validationCpuMs'] + publication['cpuMs']
    peak = r['longestThroughFirstTick']
    check(peak['endMs'] - peak['startMs'] == row['earlyPeakMs'], 'Early peak timing')
    crosses = peak['startMs'] < publication['end'] < peak['endMs'] and row['earlyPeakMs'] == row['peakMs']
    settling = r['settling']['maxPostPublicationGap']['durationMs']
    return dict(row, spansLastUpdate=crosses, walks=r['walkCounts'], publicationMs=publication['ms'], publicationCpuMs=publication['cpuMs'],
                validationAndPublicationCpuMs=combined, postWindowCpuMs=r['window']['windowCpuMs'],
                settlePeakMs=settling, extendedPostPeakMs=max(row['postPeakMs'], settling))


def read_log(folder):
    order = ORDER
    folder = folder.resolve(strict=True)
    receipts = {}

    def read(name):
        path = folder / (name + '.json')
        receipts[name] = sha(path)
        return json.loads(path.read_text())

    target, plan = read('../target'), read('../plan')
    check(receipts['../plan'] == 'e92ecb64d8780753a1612030e7defb572a3c2d308e1b619c8481f8fd863c8c09', 'Plan seal')
    check(plan['order'] == target['order'] == order and plan['revision'] == target['revision'] == HEAD, 'Run plan')
    check(target['diagnostics']['native'] == 'production', 'Expected production scheduling')
    wires = target['wires']
    check(len(wires) == 64 and digest(wires, True) == previous['WIRES'], 'Unexpected test menus')
    for name, expected in {**plan['receipt'], **read('../arm'), **read('../measure')}.items():
        check(sha(folder.parent / name) == expected, 'Changed test code')
    check(receipts['../measure'] == 'b5e4870c135afa7ae29433043528c96da44d41a056d6f09ee355966d3659b4e4', 'Measurement seal')
    for stage in STAGES:
        r = read(stage + '.end')
        check(r['code'] == 0 and r['retired'] and sha(folder / (stage + '.log')) == r['log'], stage)
    for name, count in [('focused', 139), ('scale-checks', 6)]:
        lines = (folder / (name + '.log')).read_text().splitlines()
        check({f'# pass {count}', '# fail 0', '# skipped 0', '# cancelled 0'} <= set(lines), name)
    package, install, profile = read('verified-package'), read('verified'), read('profile')
    check(package['revision'] == HEAD and package['signatureVerified'] and package['adHoc']
          and package['homePreserved'] and not package['published'], 'Package')
    check(install['detached'] and install['source'] == package['bundle'], 'Temporary app')
    check(len(read('built')) == 208 and receipts['built'] ==
          'a9076dc012f694d62499056b99e83e0538fd90d8ca178156928303130269350a', 'Compiled outputs')
    pre = read('preflight')
    screen = pre['screen']
    check(pre['isolated'] and pre['ready'] and not screen['screen']['mirrored']
          and screen['display']['id'] != screen['primaryId'], 'Extended display')
    summary, fixture = read('measurement'), read('fixture')
    check(summary == json.loads((folder / 'measurement.log').read_text().splitlines()[-1]), 'Run summary')
    check(summary['revision'] == HEAD and summary['allNormalExits'] and summary['fixture'] == fixture['totals']
          and summary['runs'] == len(summary['results']) == len(order), 'Run count')
    check(read('compiler-8')['proof']['sha256'] != read('compiler-9')['proof']['sha256'], 'Same module')
    runs, pids = [], []
    for i, mode in enumerate(order, 1):
        trial, scene, launch, placement = (read(f'{p}-{i}') for p in ('trial', 'native', 'spawn', 'placement'))
        module = read(f'compiler-{mode}')
        check(module['count'] == mode and module['inputs'] == read('compiler-dry')['inputs']
              and module['proof']['sha256'] == scene['moduleSha256'], 'Module')
        check(not module['altered'] and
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


def check_background(folder):
    folder = folder.resolve(strict=True)
    receipts = {}

    def read(name):
        path = folder / (name + '.json')
        receipts[name] = sha(path)
        return json.loads(path.read_text())

    measure = read('../measure')
    check(receipts['../measure'] == '8a03a58df96ac12fcf76a9eca859276ab6478e85d33e844e95dfe4e73ce75c5d', 'Offline measurement seal')
    for name, expected in measure.items():
        check(sha(folder.parent / name) == expected, 'Changed offline test code')
    package, install, profile = read('verified-package'), read('verified'), read('profile')
    check(package['revision'] == HEAD and package['bridge']['sha256'] == BRIDGE, 'Offline package')
    status = read('measurement.end')
    log = folder / 'measurement.log'
    check(status['retired'] and status['log'] == sha(log), 'Benchmark exit')
    lines = log.read_text().splitlines()
    check('Full validation comparison complete. No windows opened.' in lines, 'Full comparison incomplete')
    roster = json.loads(lines[0])['ownedRootReceipt']
    check(read('cleanup')['handlersUnchanged'] and read('capacity')['bridge'] == BRIDGE,
          'Background comparison cleanup')
    removed = read('removed')
    check(all(removed[k] for k in ('verifiedIdle', 'rootRemoved', 'appRemoved', 'profileAbsent')), 'Teardown')
    for path in (folder / 'tmp', package['app'], install['app'], profile['path'], roster['path']):
        check(not Path(path).exists() and not Path(path).is_symlink(), 'Temporary files remain')
    check((folder / 'validation-data-ready.json').is_file() and not (folder / 'spawn.json').exists(),
          'Expected a background comparison before any UI launches')



def read_compact(folder, script):
    def read(name):
        return json.loads((folder / (name + '.json')).read_text())

    inputs = read('inputs')
    check(inputs['revision'] == HEAD and inputs['bridge'] == BRIDGE, 'Compact build')
    for name in ('compare.mjs', 'paths.mjs'):
        expected = script if name == 'compare.mjs' else sha(HERE / name)
        check(inputs['assets'][name] == sha(folder / name) == expected, 'Benchmark script')
    for stage in ('compile', 'depth'):
        r = read(stage + '.end')
        check(r['code'] == 0 and r['retired'] and sha(folder / (stage + '.log')) == r['log'], stage)
    removed = read('removed')
    check(removed['removed'] and read('fixture-removed')['removed'], 'Compact teardown')
    for path in (Path(inputs['fixture']), Path(removed['path'])):
        check(not path.exists() and not path.is_symlink(), 'Compact files remain')
    return json.loads((folder / 'depth.log').read_text().splitlines()[-1])


def read_local(live, background, compact):
    check_background(background)
    module = (HERE / 'capacity.mjs').read_text().replace('export async function', 'async function', 1)
    embedded = '\n'.join('      ' + line for line in module.rstrip().splitlines())
    check(embedded in (background.parent / 'seed.mjs').read_text(), 'Full benchmark script')
    check(sha(background / 'capacity.json') == '52e5e9d61cb7ab26663b10711ba82b0d8168ba16e0607e6c5efa4da03c7e9016', 'Full comparison receipt')
    capacity = json.loads((background / 'capacity.json').read_text())
    return dict(live=read_log(live), capacity=capacity, depth=read_compact(compact / 'compare', sha(HERE / 'compare.mjs')),
                boundaries=read_compact(compact / 'combined-rename',
                                        'dc85008eb7901ac7f7a2ba77586892c98eabe8efede7d60de9f1ef0d3e5b22c4'))


def compare(rows, fields):
    # Adjacent launches form a pair, even in the reverse-order half of each block.
    pairs = [sorted(rows[i:i + 2], key=lambda r: r['native']) for i in range(0, len(rows), 2)]
    check(all([r['native'] for r in pair] == [False, True] for pair in pairs), 'Missing partner')
    result = {}
    for k in fields:
        savings = [a[k] - b[k] for a, b in pairs]
        result[k] = dict(original=median(a[k] for a, b in pairs), native=median(b[k] for a, b in pairs),
                         medianSaved=median(savings), faster=sum(x > 0 for x in savings),
                         pairedSavings=savings)
    return result


def path_stats(d):
    check(d['levels'] == [7, 13] and d['lengths'] == [227, 227] and d['bridge'] == BRIDGE, 'Depth control')
    check(d['totals'] == dict(files=8516, directories=196, bytes=894886, symlinks=0), 'Compact fixture')
    rows = d['records']
    sizes = [8, 16, 32, 64]
    schedule = [(i, size, depth, native) for i in range(8) for size in (sizes[::-1] if i % 2 else sizes)
                for depth in ([13, 7] if i % 2 else [7, 13])
                for native in ([False, True] if i % 4 < 2 else [True, False])]
    check([(r['round'], r['count'], r['depth'], r['native']) for r in rows] == schedule, 'Compact order')
    for r in rows:
        check(r['walks'] == (1 + 4 * r['count'] if r['native'] else 0) and r['batches'] * 8 == r['count'],
              'Compact validation coverage')
        check(all(math.isfinite(r[k]) and r[k] > 0 for k in ('ms', 'cpuMs')), 'Compact timing')
    return {str(size): {str(depth): compare([r for r in rows if r['count'] == size and r['depth'] == depth],
                                            ['ms', 'cpuMs']) for depth in d['levels']} for size in sizes}


def full_stats(d):
    check(d['depth'] == 13 and d['bytes'] == 227 and d['revision'] == HEAD and d['bridge'] == BRIDGE, 'Full run')
    check(d['totals'] == dict(files=25415, directories=329, bytes=3292041188, symlinks=0), 'Full fixture')
    rows = d['records']
    check([(r['pair'], r['native']) for r in rows] ==
          [(i, v) for i in range(8) for v in ([True, False] if i % 2 else [False, True])], 'Full order')
    for r in rows:
        check(r['walks'] == (257 if r['native'] else 0) and r['batches'] == 8, 'Full check count')
        check(all(math.isfinite(r[k]) and r[k] > 0 for k in ('ms', 'cpuMs')), 'Full timing')
    result = compare(rows, ['ms', 'cpuMs'])
    a, b = ([r['ms'] for r in rows if r['native'] == v] for v in (False, True))
    result['medianSavedPercent'] = median(100 * (x - y) / x for x, y in zip(a, b))
    return result


def summarize(data):
    boundaries = []
    for native in (False, True):
        for mode, calls in [('restore', 666), ('cancel', 386), ('close', 386), ('swap', 387)]:
            boundaries.append(dict(mode=mode, native=native, walks=calls if native else 0,
                                   delivered=64 if mode == 'restore' else 8, closed=64))
    check(data['boundaries'] == boundaries, 'Directory replacement, cancellation or close')
    live = data['live']
    check(live['revision'] == HEAD and live['bridge'] == BRIDGE and live['wireDigest'] == previous['WIRES'],
          'Product revision, bridge, or menu content')
    check(live['fixture'] == dict(files=25415, directories=329, bytes=3292041188, symlinks=0), 'Large fixture')
    runs = live['runs']
    check([r['mode'] for r in runs] == ORDER, 'Expected four alternating four-launch blocks')
    rows = []
    for r in runs:
        check(all(math.isfinite(x) and x >= 0 for x in r.values() if isinstance(x, (float, int))), 'Timing')
        check(r['peakMs'] == max(r['postPeakMs'], r['earlyPeakMs']), 'Peak callback gap')
        check(r['breaks'] == 7 and r['earlierCallbacks'] > 0 and r['finishMs'] < r['validationMs']
              and r['finishCpuMs'] > 0 and r['peakMs'] >= r['gapMs'], 'Callback coverage')
        check(abs(sum(r[k+'Ms'] for k in ['lead', 'finish', 'setup', 'first', 'remainder']) - r['gapMs']) < 1e-5,
              'First gap split')
        native = r['mode'] == 9
        expected = dict(before=129, finish=257, deferred=280) if native else dict(before=0, finish=0, deferred=0)
        check(r['walks'] == expected, 'Live directory calls')
        check(r['extendedPostPeakMs'] == max(r['settlePeakMs'], r['postPeakMs']), 'Later peaks')
        check(r['validationAndPublicationCpuMs'] == r['validationCpuMs'] + r['publicationCpuMs'], 'CPU total')
        rows.append(dict(r, native=native))
    control, native = ([r['finishMs'] for r in rows if r['native'] == v] for v in (False, True))
    return dict(live=compare(rows, [k for k in runs[0] if k.endswith('Ms')]),
                medianFinishSavedPercent=median(100 * (a-b) / a for a, b in zip(control, native)),
                peakAtFirstGroup=sum(r['peakMs'] == r['gapMs'] for r in runs),
                spanningLastUpdate=sum(r['spansLastUpdate'] for r in runs),
                peakAfterLastGroup=sum(r['peakMs'] == r['postPeakMs'] for r in runs),
                capacity=full_stats(data['capacity']), depth=path_stats(data['depth']))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', nargs=3, type=Path, metavar=('LIVE', 'BACKGROUND', 'COMPACT'))
    args = parser.parse_args()
    data = json.loads((HERE / 'result.json').read_text())
    if args.run:
        checked = read_local(*args.run)
        check(data == checked, 'Raw receipts differ from saved data')
    print(json.dumps(summarize(data), indent=2, allow_nan=False))
