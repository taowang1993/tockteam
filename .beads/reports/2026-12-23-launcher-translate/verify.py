"""Check the saved Mac results, package inventory and the installation baseline offline."""

from collections import Counter
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
import subprocess
import tarfile


HERE = Path(__file__).resolve().parent
BASE = '54539a6f7930178be0b2f513ed1db823e1ec7ced'
FIX = '4b9bc4f58f179d5339684605f5b8192017b91c5d'
VENDOR = 'plugins/trusted-raycast/vendor/google-translate.tar'
ARCHIVE = '5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54'
CASES = {'C01': ['details', 'warm', 'restart'], 'C02': ['cold', 'warm', 'restart'], 'C03': ['cold', 'warm']}
PNG = ['translate-first', 'translate-add-french', 'packaged-bundled-google-translate', 'translate-warm',
       'packaged-bundled-kaomoji', 'packaged-bundled-can-i-use', 'translate-restarted', 'translate-sample']


def blob(commit, file):
    return subprocess.check_output(['git', 'show', commit + ':' + file])


def digest(data):
    return sha256(data).hexdigest()


def inventory():
    data = blob(FIX, VENDOR)
    assert data == blob(BASE, VENDOR) and digest(data) == ARCHIVE
    files = {}
    with tarfile.open(fileobj=BytesIO(data), mode='r:') as archive:
        for member in archive:
            if member.isdir():
                continue
            name = member.name.removeprefix('tockteam-raycast-artifact/')
            assert member.isfile() and name != member.name and name not in files
            files[name] = archive.extractfile(member).read()
    lines = files.pop('SHA256SUMS').decode().splitlines()
    assert len(lines) == len(files) == 696
    assert sorted(lines) == sorted(digest(value) + '  ' + name for name, value in files.items())
    return digest(('\n'.join(lines) + '\n').encode())


def mac_session(build, commit, rows, checksum):
    assert build['source'] == commit and build['signature'] == 'ad hoc'
    assert build['inventory'] == {'entries': 696, 'files': 696, 'listSha256': checksum}
    assert build['filesBuilt'] == 208 and build['repeatBuildMatched'] and build['packagedMatches'] == 150
    assert build['managerTest']['artifact'] == ARCHIVE and build['managerTest']['passed']
    assert set(build['checks']) == set(CASES)
    for key, stages in CASES.items():
        result = build['checks'][key]
        identity = result['identity']
        assert result['namespace'] == rows[key]['namespace'] == 'bundled'
        assert result['stages'] == stages and result['approvedAtStartAndRestart']
        assert result['command'] == rows[key]['command'] == identity['extensionId'] + '/' + identity['command']
        assert identity['artifactSha256'] == rows[key]['currentDigest']
    assert build['checks']['C02']['identity']['artifactSha256'] == ARCHIVE
    assert build['canIUseRows'] == 14 and build['effectsDenied'] == ['Clipboard Copy', 'Browser opening']
    sample = build['sample']
    assert sample['verified'] and sample['language'] == 'fr' and 'bonjour tout le monde' in sample['shown'].lower()
    assert not sample['initiallySelected'] and sample['rows'] == 2
    assert len(build['sessions']) == 2 and build['cleaned'] and build['allCaptures'] == 8
    for session in build['sessions']:
        browser = session['browser']
        assert session['observedProcesses'] > 0 and session['remaining'] == 0 and session['focusedWindows'] == [0, 0]
        assert browser['initialGeometry'] == browser['finalGeometry'] == dict(width=1512, height=949, dpr=2, colorScheme='dark', skin=None)
        assert not browser['pageErrors'] and not browser['consoleErrors'] and not browser['shutdownPageErrors']
        assert browser['shutdownConsoleErrors'] == ['Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING']
    names = PNG if commit == FIX else ['before-' + name for name in PNG[1:3]]
    assert set(build['images']) == {name + '.png' for name in names}
    for name, expected in build['images'].items():
        image = (HERE / name).read_bytes()
        assert digest(image) == expected and image[:8] == b'\x89PNG\r\n\x1a\n'
        assert struct.unpack('>II', image[16:24]) == (3024, 1898)


def installation_baseline(info):
    prior = 'c993cc9acff8714b2d820c6512c7aae87fe05b9d'
    assert info['previousSource'] == prior and info['previousRun'] == 51225434970
    assert info['source'] == FIX and info['run'] == 51318868214 and info['refreshed'] == 0
    assert info['failedStep'] == 'Check out repository' and info['dependency'] == 'ccch1mneyyy/dsh-TUI'
    assert info['jobs'] == {'macOS': 158536651480, 'Linux': 158536651453, 'Windows': 158536650851}
    path = 'scripts/ueli/installed-evidence-catalog.json'
    catalog = json.loads(blob(FIX, path))
    assert not any(catalog['publication'].values())
    rows = catalog['rows']
    assert len({row['id'] for row in rows}) == len(rows) == 27
    assert Counter(row['platform'] for row in rows) == {'macOS': 12, 'Windows': 7, 'Linux': 8}
    for platform in info['jobs']:
        path = 'scripts/ueli/evidence/installed-' + platform.lower() + '.json'
        raw = blob(FIX, path)
        report = json.loads(raw)
        assert report['sourceCommit'] == prior and report['result'] == 'passed'
        for row in rows:
            if row['platform'] == platform:
                ref = row['evidence']
                assert row['required'] and ref['commit'] == prior and ref['reference'] == path
                assert ref['reportSha256'] == digest(raw)
    changed = subprocess.check_output(['git', 'diff', '--name-only', prior, FIX, '--', 'src'], text=True)
    assert changed.splitlines() == ['src/trusted-raycast-compat-api.ts', 'src/trusted-raycast-renderer.ts']


def main():
    if not __debug__:
        raise SystemExit('Run without optimization so every check executes.')
    proof = json.loads((HERE / 'checks.json').read_bytes())
    prior = json.loads(blob(BASE, '.beads/reports/2026-12-23-launcher-acceptance/review.json'))
    rows = {row['id']: row for row in prior['checks']}
    assert not proof['releaseApproved'] and len(rows) == 72 and rows['C02']['measuredDigest'] != ARCHIVE
    before, after = proof['before'], proof['after']
    checksum = inventory()
    mac_session(before, BASE, rows, checksum)
    mac_session(after, FIX, rows, checksum)
    assert before['asarSha256'] != after['asarSha256']
    assert before['saved'] == 'Language set was saved!: Auto-Detect -> French'
    form = after['form']
    assert form['saved'] == after['saved'] == 'Language set was saved! Auto-Detect -> French'
    assert [(f['title'], f['value'], f['display']) for f in form['fields']] == [
        ('Source Language', 'auto', 'Auto-Detect'), ('Target Language 1', 'fr', 'French'), ('Target Language 2', '', '')]
    assert form['overflow'] == 0 and all(f['right'] == form['left'] == 16 for f in form['fields'])
    assert {f.name for f in HERE.glob('*.png')} == set(before['images']) | set(after['images'])
    assert proof['ci']['source'] == FIX and proof['ci']['run'] == 51311017997 and len(proof['ci']['jobs']) == 6
    assert proof['localSuite'] == dict(tests=7954, fail=0, cancelled=0, todo=0, skipped=48, **{'pass': 7906})
    installation_baseline(proof['installation'])
    print('Verified 696 packaged files, three bundled commands and ten screenshots. The 27 installation records predate the fix.')


if __name__ == '__main__':
    main()
