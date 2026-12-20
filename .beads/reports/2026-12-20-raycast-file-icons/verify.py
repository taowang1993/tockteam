"""Verify the source, image inventory and sampled controls without running the Mac helper."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import struct
import subprocess

root = Path(__file__).resolve().parent
data = json.loads((root / 'proof.json').read_bytes())
revision = '4f396b9962190783d8cb3321ada589f31d108f91'
repo = root.parents[2] if root.parent.name == 'reports' else Path.cwd()


def hash_bytes(content):
    return sha256(content).hexdigest()


if not __debug__:
    raise SystemExit('Remove -O so that all assertions are checked.')
assert data['source'] == revision
for name, digest in data['sources'].items():
    blob = subprocess.check_output(['git', '--no-replace-objects', 'show', revision + ':' + name], cwd=repo)
    assert hash_bytes(blob) == digest
assert data['helper'] == 'ea1af1c1afc57baa6377d6bb8c7b41addbac16deecf50a4f2808453a6eecdcfa'
assert data['closed'] == data['retired'] == data['commands'] == 3
assert data['lookups'] == 6 and data['slots'] == 39 and data['http'] == 0
assert all(log['idle'] and log['removed'] for log in data['cleanup'])
document, folder = data['sourcesByTheme']['natural']
assert document != folder and all(len(h) == 64 for h in (document, folder))
assert data['sourcesByTheme']['circle'] == [document, folder]
assert data['sourcesByTheme']['rounded'] == [folder, document]
assert data['viewport'] == {'width': 1512, 'height': 949} and data['scale'] == 2
assert data['surface'] == dict(width=750, height=475, left=381, top=237)
assert data['skin'] is None and not data['errors']
assert len(set(data['profiles'])) == 8
html = (root / 'review.html').read_text()
states = json.loads(html.split('const states = ', 1)[1].split('const $ =', 1)[0])
routes = 'grid grid-filter grid-empty list list-filter actions list-empty dropdown labels detail'.split()
shots = data['screenshots']
assert len(states) == len(shots) == len({r['sha256'] for r in shots}) == 60
assert {p.name for p in (root / 'screenshots').iterdir()} == {r['file'] for r in shots}
assert {r['id'] for r in states} == {f'{v}-{route}-{m}' for v in ('natural', 'circle', 'rounded')
                                      for route in routes for m in ('light', 'dark')}
phases = Counter()
painted = changes = hidden = 0
for state, row in zip(states, shots):
    name = state['id'] + '.png'
    assert name == row['file'] and state['src'] == 'screenshots/' + name
    assert row['mode'] == state['theme'] and row['title'] == state['title']
    assert row['state'] == 'sdk-' + row['route'] + '-case-' + row['variant']
    assert state['id'] == '-'.join([row['variant'], row['route'], row['mode']])
    assert state['surface'] == data['surface'] and state['scale'] == data['scale']
    assert state['width'] == 1512 and state['height'] == 949
    path = root / state['src']
    assert path.resolve() == path
    body = path.read_bytes()
    assert body.startswith(b'\x89PNG\r\n\x1a\n') and hash_bytes(body) == row['sha256']
    assert struct.unpack('>II', body[16:24]) == (3024, 1898)
    assert row['first'] == row['last'] and row['visits'] == 18
    assert len(row['frames']) == 4 and row['frames'][-1] == 'visible'
    phases.update(row['frames'])
    if row['route'].endswith('-filter'):
        assert row['query'] == 'Mile' and row['focus'] == 'Search Project Filter'
    if row['route'] == 'actions':
        assert row['focus'] == 'Search Actions'
    assert row['covered'] == (2 if row['route'] == 'list-filter' else 0)
    hidden += row['covered']
    assert len(row['controls']) == len(row['changed']) > 0
    for values, count in zip(row['controls'], row['changed']):
        assert len(values) == 9 and all(0 <= v <= 765 for v in values)
        assert sum(v >= 24 for v in values) == count > 0
        painted += 1
        changes += count
assert painted == 186 and changes == 1642 and hidden == 12
assert phases == {'loading': 150, 'visible': 90}
print('Verified 60 Mac file icon screenshots, 186 visible placements and 1,674 paired samples.')
