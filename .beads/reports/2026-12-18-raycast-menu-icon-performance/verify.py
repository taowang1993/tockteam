"""Check the comparison offline. Use --run and --drawing to cross-check the original local evidence."""
from pathlib import Path
import argparse
import hashlib
import json
import math
from statistics import median

ORDER = ['fresh', 'shared', 'shared', 'fresh'] * 2
WIRES = 'cc0a30398b29ba3f42ee6abc521f96f7e05396f8aea7b39aed3e7d89cbf6c4f8'


def check(value, message):
    if not value:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def digest(value, sort=False):
    raw = json.dumps(value, sort_keys=sort, separators=(',', ':')).encode()
    return hashlib.sha256(raw).hexdigest()


def compare(runs):
    check([r['mode'] for r in runs] == ORDER, 'Incorrect order or missing trial')
    for i, r in enumerate(runs, start=1):
        check(r['trial'] == i and r['closed'] == 64, 'Invalid menu count')
        check(r['images'] == (64 if r['mode'] == 'fresh' else 1), 'Invalid native image count')
        for name, value in r.items():
            if name.endswith('Ms'):
                check(math.isfinite(value) and value >= 0, name)
        check(r['windowElapsedMs'] >= 500 and r['windowCpuMs'] >= r['firstTickCpuMs'], 'Invalid window')
        first, later = r['firstTickMs'], r['maxLaterGapMs']
        check(r['maxPostPublicationGapMs'] == max(first, later), 'Post-publication gap')
        check(r['gapMs'] == max(r['publicationMs'] + first, later), 'Publication gap')
        check(r['longestPauseMs'] >= max(first, later), 'Full restore gap')
    pairs = []
    for i in range(0, 8, 2):
        a, b = sorted(runs[i:i+2], key=lambda r: r['mode'])
        gap = a['gapMs'] - b['gapMs']
        cpu = a['windowCpuMs'] - b['windowCpuMs']
        pairs.append(dict(pair=i // 2 + 1, first=runs[i]['mode'], gapSavingsMs=gap,
                          cpuSavingsMs=cpu, fullPauseSavingsMs=a['longestPauseMs'] - b['longestPauseMs'],
                          passed=gap >= 10 and cpu >= 0))
    return dict(threshold=dict(gapMs=10, windowCpuMs=0), pairs=pairs, passed=all(p['passed'] for p in pairs))


def metrics(scene, i, mode, wires):
    r = scene['result']
    check(scene['succeeded'] and scene['appProfileHadNoInstallationMarkers'], 'Scene failed')
    check(r['restored'] and r['reader'] == 'joined' and r['count'] == 64, 'Restore failed')
    check(len(r['discovery']) == 8 and all(d['jobs'] == d['verified'] == 8 and d['readyCalls'] >= 1
                                          for d in r['discovery']), 'Discovery order')
    check(r['readiness']['missingReady'] == 0 and r['readiness']['readyCalls'] >= 8, 'Readiness')
    check(all(len(r['validation'][k]) == 8 for k in ['reads', 'joins', 'revisions']), 'Final validation')
    check(r['callbacks'] == dict(clicks=0, tracking=0, open=0, send=0), 'Menu interaction')
    check([a['stage'] for a in r['resources']] == ['before-restore', 'before-native-create', 'after-teardown']
          and all(a['passed'] for a in r['resources']), 'Resource check')
    check(len(r['memoryEstimates']) == 3 + len(r['admission']['records'])
          and all(s['pressureLevel'] == 1 for s in r['memoryEstimates']), 'Memory pressure')
    check([(b['title'], b['wireSha256']) for b in r['buttons']] == list(wires.items()), 'Menu order or content')
    check(all(b['closeAttempts'] == 1 for b in r['buttons']), 'Close attempts')
    w = r['window']
    check(w['durationMs'] == 500 and w['stepMs'] == 8 and w['windowElapsedMs'] >= 500, 'Observation length')
    pub, first = r['publication']['ms'], w['firstTickMs']
    later = (w['maxLaterGap'] or {}).get('durationMs', 0)
    check(max(first, later) == w['maxPostPublicationGap']['durationMs'], 'Sampling error')
    check(r['maxThroughFixedWindowMs'] == max(r['maxThroughFirstTickMs'], first, later), 'Full gap')
    values = dict(trial=i, mode=mode, closed=len(r['buttons']), wallMs=r['wallMs'],
                  longestPauseMs=r['maxThroughFixedWindowMs'], validationMs=r['validation']['ms'],
                  publicationMs=pub, publicationCpuMs=r['publication']['cpuMs'], firstTickMs=first,
                  firstTickCpuMs=w['firstTickCpuMs'], maxLaterGapMs=later,
                  maxPostPublicationGapMs=max(first, later), gapMs=max(pub + first, later),
                  windowCpuMs=w['windowCpuMs'], windowElapsedMs=w['windowElapsedMs'], closeMs=r['closeLoopMs'])
    check(r['sameTurn'] and r['shared'] == (mode == 'shared'), 'Publication or mode')
    values['images'] = r['icons']
    return values


def load_local(folder):
    folder = folder.resolve(strict=True)
    hashes = {}

    def read(name):
        path = folder / (name + '.json')
        hashes[name] = sha(path)
        return json.loads(path.read_text())

    target = read('../target')
    check(target['order'] == ORDER and target['runs'] == 8 and target['decision'] == dict(gapMs=10, windowCpuMs=0),
          'Run plan')
    wires = target['wires']
    check(len(wires) == 64 and digest(wires, True) == WIRES, 'Baseline payloads')
    for name, expected in read('../measure').items():
        check(sha(folder.parent / name) == expected, 'Changed check script')
    package, installed, probe = read('verified-package'), read('verified'), read('native-input')
    check(package['signatureVerified'] and package['adHoc'] and package['homePreserved']
          and package['revision'] == target['revision'] and not package['published'], 'Package identity')
    check(installed['detached'] and installed['source'] == package['bundle'] and probe['signed'], 'Installation')
    modules = {k: read('compiler-' + k) for k in ('fresh', 'shared')}
    check(modules['fresh']['inputs'] == modules['shared']['inputs'], 'Different compiler inputs')
    check(modules['fresh']['proof']['sha256'] != modules['shared']['proof']['sha256'], 'Identical trials')
    for k, m in modules.items():
        check(m['symbolPin']['sha256'] == probe['sha256'] and m['shared'] == (k == 'shared'), 'Native probe')
    for stage in ['compile', 'focused', 'package', 'copy', 'isolate', 'memory', 'sign-memory', 'verify-memory',
                  'icon-build', 'icon-sign', 'icon-verify', 'paired-tests', 'pixels', 'preflight',
                  'measurement', 'signature-after']:
        receipt = read(stage + '.end')
        check(receipt['code'] == 0 and receipt['retired'] and sha(folder / (stage + '.log')) == receipt['log'], stage)
    screen = read('preflight')['screen']
    check(not screen['screen']['mirrored'] and screen['display']['id'] != screen['primaryId'], 'Display')
    pids, runs = [], []
    for name, count in [('focused', 116), ('paired-tests', 3)]:
        lines = (folder / (name + '.log')).read_text().splitlines()
        check({f'# pass {count}', '# fail 0', '# skipped 0', '# cancelled 0'}.issubset(lines), name)
    check('Verified all 16 native screenshots' in (folder / 'pixels.log').read_text(), 'Screenshot review')
    check(probe['receipt'] == sha(folder.parent / 'prepare-run.py'), 'Probe origin')
    for i, mode in enumerate(ORDER, 1):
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
        pids.append(scene['pid'])
        runs.append(metrics(scene, i, mode, wires))
    result = read('measurement')
    check(result['results'] == runs and result['comparison'] == compare(runs), 'Results disagree')
    check(result['runs'] == 8 and result['allNormalExits'] and result['revision'] == package['revision'], 'Run count')
    check(read('retired')['normal'] == pids and len(set(pids)) == 8, 'Processes')
    check(read('cleanup')['handlersUnchanged'] and result['ownedRootReceipt']['cleanup']['removed'], 'Cleanup')
    removed = read('removed')
    check(all(removed[k] for k in ('verifiedIdle', 'rootRemoved', 'appRemoved', 'profileAbsent')), 'Teardown')
    return dict(revision=package['revision'], archive=package['archive']['sha256'], bridge=package['bridge']['sha256'],
                nativeProbe=probe['sha256'], probeSource=probe['source'], orderSha256=digest(list(wires.items())),
                payloadsSha256=digest(wires, True), screen=screen['screen']['name'], fixture=result['fixture'],
                results=runs, comparison=compare(runs), receipts=hashes)


def verify_drawing(data, path, raw):
    check(sha(path) == data['sheet']['sha256'], 'Drawing sheet changed')
    check(data['offline'] and data['sheet']['retired'] and not data['sheet']['events'], 'Preview')
    check(data['sheet']['state'][-2:] == [256, True], 'Expected 256 visible buttons')
    check(len(data['timings']) == 16 and data['controls'] == 240 and data['exactFixtureComparisons'] == 128,
          'Missing offscreen observations')
    trials = data['timings']
    values = []
    for i, mode in enumerate(ORDER):
        x, y = trials[2*i:2*i+2]
        check([x['pass'], y['pass']] == [1, 2], 'Pass order')
        a, b = (x, y) if mode == 'fresh' else (y, x)
        check(a['arm'] == 'fresh-symbol' and b['arm'] == 'shared-symbol', 'Arm')
        check(a['sourcePointers'] == a['buttonPointers'] == 64 and b['sourcePointers'] == b['buttonPointers'] == 1,
              'Image count')
        check(a['items'] == b['items'] == 64 and a['pair'] == b['pair'] == i+1, 'Batch')
        check(a['bitmapBytes'] == b['bitmapBytes'] > 0, 'Bitmap size')
        values.append(dict(pair=i+1, first=mode, draw=a['drawMs'] - b['drawMs'],
                           fraction=1-b['drawMs']/a['drawMs'], inclusive=a['totalMs'] - b['totalMs'],
                           setup=a['prepareMs'] - b['prepareMs']))
    check(data['pairs'] == values, 'Paired drawing results')
    savings = {key: median(p[key] for p in values) for key in ['draw', 'fraction', 'inclusive', 'setup']}
    savings['positive'] = sum(p['draw'] > 0 for p in values)
    for mode in ['fresh', 'shared']:
        savings[mode] = median(t['drawMs'] for t in trials if t['arm'] == mode + '-symbol')
    check(data['stats'] == savings, 'Offscreen medians')
    if raw:
        evidence = raw / 'offscreen.log'
        check(sha(evidence) == data['sha256'], 'Drawing evidence changed')
        log = json.loads(evidence.read_text())
        check(log['offscreen'] and log['windows'] == log['statusItemsCreated'] == 0, 'Offscreen run')
        check(log['timings'] == trials and len(log['checks']) == 240, 'Raw timing records')
        for c in log['checks']:
            check(c['distinctSource'] and c['stateMatches'] and c['delta'][0] == 0
                  and c['controlSha256'] == c['candidateSha256'] and c['baselineDiffFromNoIcon'][0] >= 12,
                  'Pixel or layout control failed')
        names = {f'Saved benchmark-{n:03d}' for n in range(64)}
        check(len(log['captures']) == 128 and len(set(log['appearances'])) == 2, 'Offscreen captures')
        for theme in log['appearances']:
            rows = [c for c in log['captures'] if c['appearance'] == theme]
            check({c['title'] for c in rows} == names, 'Captured titles')
            check(all(c['control'] == c['shared'] and c['png'][0] == c['png'][1] for c in rows), 'Pixel mismatch')
    print('Median offscreen drawing savings', round(savings['draw'], 2), 'ms')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', type=Path)
    parser.add_argument('--drawing', type=Path, help='Directory containing the original offscreen.log')
    args = parser.parse_args()
    verify_drawing(json.loads(Path(__file__).with_name('drawing.json').read_text()),
                   Path(__file__).with_name('drawing.png'), args.drawing)
    record = json.loads(Path(__file__).with_name('result.json').read_text())
    check(record['payloadsSha256'] == WIRES, 'Reference')
    check(record['fixture'] == dict(files=25415, directories=329, bytes=3292041188, symlinks=0), 'Sample catalog')
    check(len(record['receipts']) == 52 and all(len(v) == 64 for v in record['receipts'].values()), 'Evidence hashes')
    check(record['comparison'] == compare(record['results']), 'Comparison')
    if args.run:
        check(load_local(args.run) == record, 'Local evidence differs from the report')
    for mode in ('fresh', 'shared'):
        group = [r for r in record['results'] if r['mode'] == mode]
        print(mode, {k: round(median(r[k] for r in group), 2)
                     for k in ['wallMs', 'longestPauseMs', 'gapMs', 'maxPostPublicationGapMs', 'windowCpuMs']})
    print('Pairs meeting both thresholds', sum(p['passed'] for p in record['comparison']['pairs']), 'of 4')


if __name__ == '__main__':
    main()
