"""Recheck the 64-menu timings and stack counts. Use --run to replay the original local recordings."""
from pathlib import Path
from collections import Counter
import argparse
import hashlib
import json
import math
from statistics import median

ORDER = ['plain', 'profile', 'profile', 'plain'] * 2
REVISION = '2a3effaed17c43585531ef0842fb876c0cc2d712'
PHASES = ('Publish', 'Tail', 'Later')
WIRES = 'cc0a30398b29ba3f42ee6abc521f96f7e05396f8aea7b39aed3e7d89cbf6c4f8'


def check(value, message):
    if not value:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def digest(value, sort=False):
    raw = json.dumps(value, sort_keys=sort, separators=(',', ':')).encode()
    return hashlib.sha256(raw).hexdigest()


def section(window, start, end, trim=0):
    """Choose running samples by offset in ms. Count each once, including nested stacks."""
    records = [window['signatures'][index] for ns, _, index in window['stream']
               if start + trim <= ns / 1e6 < end - trim]
    buttons = [s for s in records if s['work'] == 'button']
    return dict(total=len(records), work=dict(Counter(s['work'] for s in records)),
                callers=dict(Counter(s['route'] for s in buttons)),
                content=dict(Counter(s['content'] for s in buttons)),
                statusOrCommit=sum(s['status'] or s['commit'] for s in records),
                scene=sum(s['scene'] for s in records), replica=sum(s['replica'] for s in records),
                commit=sum(s['commit'] for s in records))


def interval(window, name, pid, elapsed):
    v, selected = window['validation'], window['selected']
    check(v['expectedPid'] == v['beginPid'] == v['endPid'] == selected['processPid'] == pid
          and v['mainTid'] == selected['mainTid'] and selected['state'] == 'Running', 'Wrong process or thread')
    duration = (v['endNs'] - v['beginNs']) / 1e6
    check(v['signpostName'] == 'TockSavedMenu' + name and v['uniqueMatchingRows'] == 2
          and v['withinFiveMs'] and abs(duration - elapsed) <= 5
          and abs(duration - v['windowMs']) < 1e-5 and abs(v['measuredJsWallMs'] - elapsed) < 1e-5,
          'Marker boundaries')
    stream = window['stream']
    check(len(stream) == selected['selectedSampleCount'] > 0
          and all(0 <= ns < v['endNs'] - v['beginNs'] and weight > 0 and 0 <= i < len(window['signatures'])
                  for ns, weight, i in stream), 'Sample bounds')
    total = section(window, 0, duration)
    check(total['statusOrCommit'] == window['groups']['statusItemOrCommit']['samples']
          and total['work'].get('button', 0) == window['groups']['drawStatusButton']['samples'], 'Frame totals')
    return dict(durationMs=round(duration, 6), errorMs=round(abs(duration - elapsed), 6),
                all=total, interior=section(window, 0, duration, 5))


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
    return entry, details


def validation_samples(result, window):
    """Intersect the pre-publication gap with validation, relative to the first publication marker."""
    validation, gap = result['validation'], result['longestThroughFirstTick']
    zero = result['publication']['start']
    low = max(validation['start'], gap['startMs']) - zero
    high = min(validation['end'], gap['endMs']) - zero
    check(-500 <= low < high <= 0, 'Validation coverage')
    timestamps = {ns for ns, _, _ in window['prelude']}
    check(len(timestamps) == len(window['prelude']), 'Ambiguous sample time')
    names = dict(window['preceding'])

    def counts(trim):
        times = {t for t in timestamps if low + trim <= t / 1e6 < high - trim}
        opening, stat = (times.intersection(names['libsystem_kernel.dylib ' + k]) for k in ['__open', 'lstat'])
        return dict(total=len(times), open=len(opening), lstat=len(stat), either=len(opening | stat))

    return dict(all=counts(0), interior=counts(5))


def profile(read, i, pid, m):
    recorder, exported, data = (read(f'{key}-{i}') for key in ('recorder', 'exported', 'phases'))
    check(recorder['targetPid'] == exported['targetPid'] == pid and recorder['verifiedTarget']
          and recorder['noPrompt'] and recorder['retired'] and recorder['terminal'] == dict(code=0, signal=None),
          'Recording identity')
    check(data['verified'] and data['trial'] == i and set(data['windows']) == set(PHASES), 'Recording count')
    windows = data['windows']
    checks = [windows[k]['validation'] for k in PHASES]
    check(len({v['mainTid'] for v in checks}) == 1
          and all(0 <= b['beginNs'] - a['endNs'] < 5e6 for a, b in zip(checks, checks[1:])), 'Marker order')
    durations = [m['publicationMs'], m['firstTickMs'], m['windowElapsedMs'] - m['firstTickMs']]
    measures = {k: interval(windows[k], k, pid, elapsed) for k, elapsed in zip(PHASES, durations)}
    offset = m['laterStartMs'] - m['firstTickMs']
    end = offset + m['laterGapMs']
    measures['LongestLater'] = dict(all=section(windows['Later'], offset, end),
                                    interior=section(windows['Later'], offset, end, 5))
    return measures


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
    check(target['order'] == ORDER and target['runs'] == 8 and target['revision'] == REVISION, 'Run plan')
    wires = target['wires']
    check(len(wires) == 64 and digest(wires, True) == WIRES, 'Menu payloads')
    for name, expected in {**read('../arm'), **read('../measure')}.items():
        check(sha(folder.parent / name) == expected, 'Changed check script')
    check(len(read('built')) == 208 and hashes['built'] ==
          '601dfdf4d2fb34841f31a9c964a4d2dc67339a6bec6d542ffddc099c7fc76577', 'Compiled files')
    package, installed, probe = read('verified-package'), read('verified'), read('marker-build')
    check(package['signatureVerified'] and package['adHoc'] and package['homePreserved']
          and package['revision'] == REVISION and not package['published'], 'Package identity')
    check(installed['detached'] and installed['source'] == package['bundle'] and probe['signed'], 'Installation')
    module = read('compiler')
    check(module['marker']['sha256'] == probe['sha256'] and read('trace-inputs')['trace-marker.cc'] == probe['source'],
          'Marker identity')
    for name in ['compile', 'focused', 'package', 'copy', 'isolate', 'memory', 'sign-memory', 'verify-memory',
                 'classification', 'compile-marker', 'sign-marker', 'check-marker', 'preflight',
                 'measurement', 'signature-after']:
        stage(name)
    base = '../control-g1xz7fjk/'
    controls = read(base + 'verified')
    rejected = ['wrong-image', 'wrong-offset', 'wrong-pid', 'wrong-length']
    check(controls == dict(accepted=list(PHASES), rejected=rejected), 'Control recordings')
    for case in rejected:
        receipt = read(base + case + '.end')
        check(receipt['retired'] and receipt['code'] == 1
              and receipt['log'] == sha(folder / (base + case + '.log')), 'Negative control')
    windows = read(base + 'phases-1')['windows']
    for k in PHASES:
        v = windows[k]['validation']
        check(interval(windows[k], k, v['expectedPid'], v['measuredJsWallMs'])['errorMs'] <= 0.16, 'Control clock')
    control = read(base + 'marker-build')
    check(control['actualDecoders'] == probe['actualDecoders'] and control['source'] == probe['source'],
          'Different control decoder or marker')
    check(read(base + 'removed')['rootRemoved'], 'Control cleanup')
    screen = read('preflight')['screen']
    check(not screen['screen']['mirrored'] and screen['display']['id'] != screen['primaryId'], 'Display')
    for name, count in [('focused', 116), ('classification', 3)]:
        lines = (folder / (name + '.log')).read_text().splitlines()
        check({f'# pass {count}', '# fail 0', '# skipped 0', '# cancelled 0'}.issubset(lines), name)
    pids, runs = [], []
    result = read('measurement')
    check(result['runs'] == len(result['results']) == 8 and result['allNormalExits']
          and result['revision'] == REVISION, 'Measurement')
    for i, mode in enumerate(ORDER, 1):
        trial, scene, launch = (read(f'{prefix}-{i}') for prefix in ('trial', 'native', 'spawn'))
        check(trial['mode'] == mode and trial['complete'] and trial['retired'] and trial['homePreserved']
              and trial['exit'] == dict(code=0, signal=None) and not trial['mainFault']
              and not trial['extensionChildObserved'], 'Launch or exit')
        check(launch['pid'] == trial['pid'] == scene['pid'] and launch['firstArg'] == '--use-mock-keychain',
              'Process identity')
        check(scene['sha256'] == package['bridge']['sha256']
              and scene['moduleSha256'] == module['proof']['sha256'], 'Module identity')
        check(trial['screen'] == screen and trial['before']['focusedWindowCount'] == 0
              and trial['after']['focusedWindowCount'] == 0, 'Placement or focus')
        check(trial['placement']['armedBeforeWindows'] and trial['placement']['windows']
              and all(not w['focusable'] and w['displayId'] == screen['display']['id']
                      for w in trial['placement']['windows']), 'Test window')
        pids.append(scene['pid'])
        entry, details = metrics(scene, i, mode, wires)
        check(result['results'][i - 1] == entry, 'Trial measurements disagree')
        row = {**entry, **details}
        if mode == 'profile':
            for k in ['toc', 'os-signpost', 'time-profile']:
                stage(f'export-{i}-{k}')
            for k in PHASES:
                stage(f'decode-{i}-{k}')
            row['samples'] = profile(read, i, scene['pid'], row)
            row['validationSamples'] = validation_samples(scene['result'], read(f'phases-{i}')['windows']['Publish'])
        else:
            check(not (folder / f'recorder-{i}.json').exists(), 'Unexpected recording')
        runs.append(row)
    check(read('retired')['normal'] == pids and len(set(pids)) == 8, 'Processes')
    roster = result['ownedRootReceipt']
    check(read('cleanup')['handlersUnchanged'] and roster['cleanup']['removed']
          and roster['cleanup']['verifiedIdentity'], 'Cleanup')
    removed = read('removed')
    check(all(removed[k] for k in ('verifiedIdle', 'rootRemoved', 'appRemoved', 'profileAbsent')), 'Teardown')
    for path in [folder / 'tmp', installed['app'], read('profile')['path'], roster['path']]:
        check(not Path(path).exists() and not Path(path).is_symlink(), 'Temporary output remains')
    return dict(revision=REVISION, bridge=package['bridge']['sha256'], archive=package['archive']['sha256'],
                classifier={k: read('trace-inputs')[k] for k in ('groups.js', 'groups.test.mjs')},
                wireDigest=WIRES, fixture=result['fixture'], runs=runs, records=hashes)


def combine(sections):
    totals = {}
    for key in ('total', 'statusOrCommit', 'scene', 'replica', 'commit'):
        totals[key] = sum(s[key] for s in sections)
    for key in ('work', 'content', 'callers'):
        total = Counter()
        for row in sections:
            total.update(row[key])
        totals[key] = dict(total)
    return totals


def analysis(runs):
    check([r['mode'] for r in runs] == ORDER, 'Launch order')
    for i, r in enumerate(runs, 1):
        check(i == r['trial'] and r['closed'] == 64, 'Trial identity')
        check(all(math.isfinite(v) and v >= 0 for k, v in r.items() if k.endswith('Ms') and k != 'observerOffsetMs'),
              'Invalid timing')
        check(abs(r['throughFirstMs'] - r['beforeMs'] - r['publicationMs'] - r['firstTickMs']
                  - r['observerOffsetMs']) < 1e-5 and abs(r['observerOffsetMs']) < 5, 'Pause boundaries')
        check(r['longestPauseMs'] == max(r['throughFirstMs'], r['laterGapMs'])
              and r['beforeMs'] >= r['validationInPauseMs'] and r['windowElapsedMs'] >= 500
              and r['firstTickMs'] <= r['laterStartMs'] <= r['windowElapsedMs'] - r['laterGapMs'] + 1e-5,
              'Observation bounds')
        check(abs(r['windowCpuMs'] - r['firstTickCpuMs'] - r['laterCpuMs']) < 1e-5, 'Main CPU')
        check(('samples' in r) == (r['mode'] == 'profile'), 'Unexpected recording')
        if 'samples' not in r:
            continue
        for k in (*PHASES, 'LongestLater'):
            part = r['samples'][k]
            if k in PHASES:
                measured = dict(Publish=r['publicationMs'], Tail=r['firstTickMs'],
                                Later=r['windowElapsedMs'] - r['firstTickMs'])[k]
                check(0 <= part['errorMs'] <= 5 and
                      abs(abs(measured - part['durationMs']) - part['errorMs']) < 1e-5, 'Marker timing')
            check(0 <= part['interior']['total'] <= part['all']['total'], 'Trimmed count')
            for s in (part['all'], part['interior']):
                check(sum(s['work'].values()) == s['total']
                      and s['statusOrCommit'] == s['total'] - s['work'].get('other', 0)
                      and sum(s['callers'].values()) == sum(s['content'].values()) == s['work'].get('button', 0),
                      'Overlapping categories')

    result = {}
    for mode in ('plain', 'profile'):
        result[mode] = {k: round(median(r[k] for r in runs if r['mode'] == mode), 1)
                        for k in runs[0] if k.endswith('Ms')}
    # Positive differences indicate longer pauses or higher CPU with the profiler attached.
    differences = []
    for i in range(0, len(runs), 2):
        a, b = sorted(runs[i:i + 2], key=lambda r: r['mode'])
        differences.append({k: round(b[k] - a[k], 1) for k in
                            ['longestPauseMs', 'publicationMs', 'firstTickMs', 'laterGapMs', 'windowCpuMs']})
    result['pairedDifferencesMs'] = differences
    profiled = [r['samples'] for r in runs if 'samples' in r]
    result['totals'] = {k: {band: combine([trace[k][band] for trace in profiled])
                            for band in ('all', 'interior')} for k in (*PHASES, 'LongestLater')}
    result['validationSamples'] = {band: dict(sum((Counter(r['validationSamples'][band]) for r in runs
                                                    if 'samples' in r), Counter()))
                                   for band in ('all', 'interior')}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', type=Path, help='local directory of saved launch records')
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    result = folder / 'result.json'
    check(sha(result) == 'ad530fba91456242b1f2a3b3c256038b4ec99667305902fbec472d5af44e748c', 'Saved results changed')
    check(sha(folder / 'timeline.svg') == 'e2e1b5e1ba446bda0144ba5b7bd985c4f453aa418a91d0ac44b208a758d0f62b', 'Timeline changed')
    data = json.loads(result.read_text())
    for name in ('groups.js', 'groups.test.mjs'):
        check(sha(folder / name) == data['classifier'][name], 'Classifier files changed')
    check(data['revision'] == REVISION and data['wireDigest'] == WIRES, 'Baseline')
    check(data['fixture'] == dict(files=25415, directories=329, bytes=3292041188, symlinks=0), 'Roster')
    computed = analysis(data['runs'])
    check(computed == data.pop('summary'), 'Summary mismatch')
    if args.run:
        check(load_local(args.run) == data, 'Local measurements disagree')
        print(f"Verified {len(data['records'])} saved records, including removal and signature checks.")
    for mode in ('plain', 'profile'):
        m = computed[mode]
        print(f"{mode} median full pause {m['longestPauseMs']:.1f} ms, later gap {m['laterGapMs']:.1f} ms")
    for name, bands in computed['totals'].items():
        sample = bands['all']
        print(f"{name} {sample['total']} samples, {sample['work'].get('button', 0)} drawing buttons")
    print('Verified eight 64-menu launches, four recordings and twelve time intervals.')


if __name__ == '__main__':
    main()
