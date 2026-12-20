"""Check the saved measurements against the tested Git objects, without launching the app."""
from collections import Counter
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2] if HERE.parent.name == 'reports' else Path.cwd()
START = 'da6b8ecec9785ef8f803aed40a23f0ab15555b66'
GRID = '4fef44be34263e4aad7b2a05cca347342f6218a0'
MENU = '4f396b9962190783d8cb3321ada589f31d108f91'
CATALOG = '3446cf5fc84987b58f69b87ff4d1d1bec0ad6788'


def git(*args, data=None):
    return subprocess.run(['git', '--no-replace-objects', *args], cwd=ROOT, check=True,
                          input=data, stdout=subprocess.PIPE, timeout=40).stdout


def digest(data):
    return sha256(data).hexdigest()


def read_sources(files):
    requests = ''.join(MENU + ':' + name + '\n' for name in sorted(files))
    contents = git('cat-file', '--batch', data=requests.encode())
    offset = 0
    for name in sorted(files):
        stop = contents.index(b'\n', offset)
        _, kind, size = contents[offset:stop].split()
        assert kind == b'blob'
        offset = stop + 1 + int(size)
        assert contents[offset] == 10
        yield name, contents[stop + 1:offset]
        offset += 1
    assert offset == len(contents)


def verify_catalog(named):
    original = named['original']
    assert original['commit'] == CATALOG
    def artifact(key):
        data = git('show', CATALOG + ':' + original['directory'] + key + '.json')
        assert digest(data) == original[key]
        return json.loads(data)

    tests, refs = artifact('cases'), artifact('coordinates')
    paths = {ref['path'] for ref in refs}
    assert len(paths) == 217 and sum(len(ref['clauses']) for ref in refs) == 629
    files = dict(read_sources(paths))
    cases = named['cases']
    assert len(cases) == named['files'] == 135
    assert all(digest(files[path]) == row['sha256'] for path, row in cases.items())
    assert sum(r['passCount'] for r in cases.values()) == named['total'] == 1927
    assert sum(r['skipped'] for r in cases.values()) == named['extra'] == 1
    targets = Counter((r['file'], r['name']) for r in tests)
    assert len(targets) == len(tests) == named['named'] == 250
    assert Counter((path, t) for path, r in cases.items() for t in r['titles']) == targets
    assert named['retry']['passed'] == cases['tests/user-raycast-catalog.test.ts']['passCount'] == 44
    assert named['retry']['retry'] == cases['tests/user-raycast-catalog.test.ts']['tap']

    lines = {key: (line, sha) for key, line, sha in named['lines']}
    assert len(lines) == len(named['lines']) == len(refs) == 510
    assert len({(r['path'], lines[r['id']][0]) for r in refs}) == 508
    counts = Counter()
    for r in refs:
        line, sha = lines[r['id']]
        assert line > 0
        content = files[r['path']].splitlines()[line - 1]
        assert digest(content) == sha
        if sha != r['sha256']:
            assert r['id'] == 'e315' and r['line'] == line
            assert digest(content.replace(b'timeout: 45_000', b'timeout: 20000')) == r['sha256']
            counts['timeout'] += 1
        else:
            counts['same' if line == r['line'] else 'moved'] += 1
    assert counts == named['counts'] == {'same': 429, 'moved': 80, 'timeout': 1}


def verify_suite(data):
    assert data['source'] == MENU and git('rev-parse', MENU + ':src').decode().strip() == data['tree']
    assert [r['source'] for r in data['compared']] == [START, GRID]
    assert [r['passed'] for r in data['compared']] == [7226, 7227]
    assert data['builds']['mask'] == ['launcher.js', 'launcher.js.map']
    assert data['builds']['menu'] == ['user-raycast/menu-native.node']
    reg = data['regression']
    assert reg['source'] == MENU and reg['files'] == 952 and reg['buildFiles'] == 208
    assert reg['build'] == data['named']['build']
    assert reg['named'] == {'normal': 237, 'configured': 13}
    mac = {'artwork', 'owned', 'appinfo', 'bundled', 'idle', 'inventory'}
    groups = reg['checks']
    ordinary = set(groups) - mac
    assert len(ordinary) == reg['batches'] == 28
    assert sum(groups[k]['passCount'] for k in ordinary) == reg['first'] == 7227
    assert all(not groups[k]['skipped'] for k in mac)
    conditions = reg['conditional']
    assert sum(groups[k]['skipped'] for k in ordinary) == len(conditions) == reg['conditions'] == 47
    assert Counter(a for a, b in conditions.values()) == +Counter({k: groups[k]['skipped'] for k in ordinary})
    enabled = Counter(b for a, b in conditions.values())
    assert enabled.pop('linux') == reg['linux'] == 8
    assert enabled.pop('translation') == reg['translation'] == 1
    assert sum(enabled.values()) == reg['configured'] == 38 and reg['nested'] == 8
    enabled['appinfo'] += reg['nested']
    assert enabled == {k: groups[k]['passCount'] for k in mac}
    assert sum(row['passCount'] for row in groups.values()) == reg['preLinuxAndTranslation'] == 7273
    assert reg['first'] + reg['conditions'] + reg['nested'] == reg['total'] == 7282
    verify_catalog(data['named'])
    proof = ROOT / '.beads/reports/2026-12-20-raycast-file-icons/proof.json'
    assert digest(proof.read_bytes()) == data['fileIcons']
    assert data['catalog']['receipts'] == {'Matched': 104}
    summary = data['catalog']['summary']
    assert sum(summary['citedBy'].values()) == summary['clauses'] == 131 and summary['byGroup'] == 37
    visual = data['visual']
    assert visual['source'] == GRID and visual['states'] * 2 == visual['total'] == 306
    assert visual['unchanged'] == 292 and len(set(visual['changes'])) == 14
    proof = ROOT / '.beads/reports/2026-12-20-raycast-image-masks/proof.json'
    assert digest(proof.read_bytes()) == visual['gallery']
    release = data['release']
    assert release['tests'] == 48 and release['catalog']['rows'] == release['catalog']['verified'] == 27
    assert release['source'] == 'a6326d274358413e613c62854c424cabd37b1063'
    assert release['changes'] == 1911 and release['src'] == 376 and not any(release['flags'].values())


def verify_duration(data):
    recovery = data['recovery']
    summary = recovery['summary']
    assert recovery['bridge'] == data['builds']['native'] == 'd8280920ed4e49651012d78ccda89a5c60eeb5756e539313f7449f7e3207a6c3'
    assert recovery['expectations'] > 0 and recovery['checkpoints'] == 33
    samples = recovery['measurements']
    assert [s['completed'] for s in samples] == list(range(0, 961, 30))
    assert all(a['at'] < b['at'] for a, b in zip(samples, samples[1:]))
    assert all(not {'Timeout', 'Immediate'}.intersection(s['resources']) for s in samples)
    for key in ('heapUsed', 'rss', 'files', 'external', 'arrayBuffers'):
        first, *values = [point[key] for point in samples]
        assert summary['memory'][key] == dict(initial=first, first=values[0], low=min(values),
                                               high=max(values), last=values[-1])
    assert recovery['cleanup']['idle'] and recovery['cleanup']['removed']
    assert summary['current'] == 56 * 8 and summary['trial'] == 64 * 8 and summary['cases'] == 960
    actions = 'edit launch disable retire close replace adopt retry'.split()
    assert summary['countsByAction'] == recovery['casesByAction'] == dict.fromkeys(actions, 120)
    assert recovery['fields'] == ['action', 'position', 'pauseMs', 'startLagMs', 'recoveryMs']
    rows = recovery['timings']
    assert len(rows) == summary['cases'] and all(elapsed > 0 for *_, elapsed in rows)
    assert {tuple(r[:3]) for r in rows} == {
        (action, position, pause) for action in actions
        for pause in (0, 1) for position in range(0 if pause else 8, 64)}
    assert round(summary['maxLagMs'], 3) == max(r[3] for r in rows)
    for i, block in enumerate(recovery['intervals']):
        assert round(block['maxLagMs'], 3) == max(r[3] for r in rows[i * 30:(i + 1) * 30])
    assert len(recovery['intervals']) == 32 and summary['reads'] == summary['joins']
    for k in ('attempts', 'reserved', 'updates', 'walks', 'reads', 'joins'):
        assert sum(row[k] for row in recovery['intervals']) == summary[k] > 0
    def timestamp(key):
        return datetime.fromisoformat(recovery[key].replace('Z', '+00:00'))
    actual = (timestamp('end') - timestamp('start')).total_seconds()
    assert round(actual * 1000) == summary['elapsedMs'] >= 959 * recovery['pace']
    assert len(data['endurance']) == 2
    for test, rev, interval in zip(data['endurance'], (START, GRID), (8400, 9120)):
        assert test['revision'] == rev and test['interval'] == interval
        assert (test['last'] - test['first']) / 1000 == test['seconds'] >= interval
        assert test['focus'] == 'Search Actions' and test['visuals'] == 42 and test['dates'] == 6
        assert len(test['profiles']) == 8 and 'dark/null' in test['profiles']
        assert all(row['count'] > 0 and len(row['hash']) == 64 for row in test['profiles'].values())
        assert sum(row['count'] for row in test['profiles'].values()) == test['observations'] > interval // 25
        assert test['finish'] == ['2h'] * 6 and test['cleanup']['idle'] and test['cleanup']['removed']


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Run without -O so that all assertions are checked.')
    record = json.loads((HERE / 'results.json').read_bytes())
    verify_suite(record)
    verify_duration(record)
    print('Verified the test totals, compatibility references, image review, restore and endurance records.')
