"""Check the saved TockLauncher artwork evidence offline, without launching the app."""
import base64
import hashlib
import json
import struct
from collections import Counter
from itertools import product
from pathlib import Path

root = Path(__file__).resolve().parent
proof = json.loads((root / 'proof.json').read_text())
table = (root / 'review.html').read_text().split('const states = ', 1)[1]
states = json.JSONDecoder().raw_decode(table)[0]
files = {item['file']: item for item in proof['screenshots']}
expected = {p.name for p in (root / 'screenshots').iterdir()}
assert set(files) == expected and len(files) == len(states) == 48
assert Counter(s['group'] for s in states) == {
    'Before and After': 12, 'Appearance Changes': 14, 'Fallback Images': 20, 'Mac Menu Icons': 2,
}
assert proof['source'] == '4fef44be34263e4aad7b2a05cca347342f6218a0'
assert proof['base'] == 'da6b8ecec9785ef8f803aed40a23f0ab15555b66'
assert proof['menu']['before']['source'] == proof['source']
assert proof['menu']['after']['source'] == '4f396b9962190783d8cb3321ada589f31d108f91'
assert len({s['src'] for s in states}) == len(states)
for state in states:
    name = state['id'] + '.png'
    assert state['src'] == 'screenshots/' + name
    target = root / state['src']
    assert target.resolve() == target
    data = target.read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>2I', data[16:24]) == (3024, 1898)
    assert (state['width'], state['height'], state['scale']) == (1512, 949, 2)
    record = files[name]
    assert state['theme'] == record['mode'] and state['title'] == record['title']
    assert hashlib.sha256(data).hexdigest() == record['sha256']
    if state['group'] == 'Mac Menu Icons':
        assert record['sha256'] == proof['macViews']['shots'][name]
        assert state['surface'] == dict(width=1512, height=949, left=0, top=0)
    else:
        assert state['surface'] == proof['surface']
        if state['group'] == 'Before and After':
            phase = 'before' if '-before-' in name else 'after'
            sample = record['state'] + '-' + record['mode'] + '.png'
            assert record['sha256'] == proof[phase][sample]['sha256']

for phase, failed in [('before', 6), ('after', 0)]:
    board = proof[phase]
    assert len(board) == 8 and sum(len(s['samples']) for s in board.values()) == 132
    assert sum(bool(s['failures']) for s in board.values()) == failed
for mode in ['light', 'dark']:
    name = 'extension-art-fill-' + mode + '.png'
    assert proof['before'][name]['sha256'] == proof['after'][name]['sha256']
    assert files['appearance-fill-' + mode + '.png']['sha256'] == proof['after'][name]['sha256']

# One result per case, view and appearance. The smaller gallery shows the mixed fallback case.
cases = proof['sampleCases']
routes = ['grid', 'grid-filter', 'grid-empty', 'list', 'list-filter', 'list-empty', 'actions', 'detail', 'dropdown', 'labels']
results = proof['results']
assert len(cases) == 14 and len(results) == 280 and len(proof['profiles']) == 8
assert {(q['case'], q['route'], q['mode']) for q in results} == set(product(cases, routes, ['light', 'dark']))
assert sum(q['samples'] for q in results) == 868
assert Counter(stage for q in results for stage in q['stages']) == proof['renderedFrames'] == {'visible': 420, 'loading': 400}
for row in results:
    case = cases[row['case']]
    assert case['consumers'] == 13 and case['stages'][-1]['awaiting'] == 0
    assert len(case['stages']) == len(row['stages']) and row['stages'][-1] == 'visible'
    assert 0 < row['samples'] <= row['rendered']
    if row['route'] in routes[:7]:
        assert row['filter'][-1] == 'Milestone'
    if row['case'] == 'mixed-fallback':
        assert files['fallback-' + row['route'] + '-' + row['mode'] + '.png']['sha256'] == row['sha256']

# AppKit reported full raster hashes separately from the offscreen readback.
a, b = (proof['macFrames'][key] for key in ('before', 'after'))
assert len(a) == 17 and a.keys() == b.keys()
assert {k for k in a if a[k] != b[k]} == {'fitted-rounded', 'fitted-circle'}
for phase in ('before', 'after'):
    for shape, images in proof['menu'][phase]['images'].items():
        digests = proof['macFrames'][phase][shape]
        assert digests[0] == digests[2] and len(images) == 2
        for i, image in enumerate(images):
            raw = base64.b64decode(image['rgba'], validate=True)
            assert len(raw) == 4096
            assert hashlib.sha256(raw).hexdigest() == image['sha256'] == digests[i]
            points = [(n % 32, n // 32) for n, alpha in enumerate(raw[3::4]) if alpha]
            x, y = zip(*points)
            assert [min(x), min(y), max(x), max(y)] == image['bounds']
            if shape == 'fitted-circle' and phase == 'after':
                assert image['bounds'] == [8, 8, 23, 23]
            else:
                assert image['bounds'] == ([8, 0, 23, 31] if i else [0, 8, 31, 23])
            if shape == 'fitted-rounded':
                corner = raw[4 * (8 if i else 8 * 32) + 3]
                assert (corner == 255 if phase == 'before' else corner < 128)
for report in proof['macViews']['views']:
    assert report['total'] == 8192 and report['errors'] == 0 and not report['bad']
    assert len(report['view']['paint']) == 8 and all(x['fits'] for x in report['view']['paint'])
print('Verified 48 screenshots, 280 artwork cases, 132 corrected launcher samples and eight AppKit rasters.')
