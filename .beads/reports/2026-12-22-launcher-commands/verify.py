"""Read the installed launcher receipts and check every published capture offline."""

import hashlib
import json
from pathlib import Path
import re
import struct


def check(condition, description):
    if not condition:
        raise ValueError(description)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify(folder):
    raw = (folder / 'checks.json').read_bytes()
    facts = json.loads(raw)
    check(facts['source'] == '2b940000fbb506518c98934fecd8a3e1dceb3fe0', 'Tested source')
    check(facts['platform'] == 'macOS arm64' and facts['signature'] == 'ad hoc', 'Package identity')
    check(facts['archive'] == '3a654f8876668fe6737acd52d172795b79a7af5affdb456e1f535e08f7090809', 'Archive digest')
    path = '.beads/reports/2026-12-21-raycast-acceptance-review/review.json'
    check(facts['inventory'] == path, 'Inventory path')
    inventory = (folder.parents[2] / path).read_bytes()
    check(digest(inventory) == facts['inventoryDigest'], 'Command inventory changed')
    commands = facts['checks']
    check(set(commands) == {f'C{n:02d}' for n in range(1, 16)}, 'Command set')
    expected = [row for row in json.loads(inventory)['checks'] if row['id'].startswith('C')]
    check(len(expected) == len(commands), 'Inventory length')
    references = []
    for row in expected:
        key = row['id']
        item = commands[key]
        check(all(item[k] == row[k] for k in ('command', 'namespace', 'digest')), key)
        result = item['results']
        if key <= 'C03':
            check(item['namespace'] == 'bundled' and 'warm' in result['observations'], key)
            check(result['verified'] and re.fullmatch('[0-9a-f]{64}', result['childDigest']), key)
            references.append(result['image'])
        elif key <= 'C07':
            action = result['action']
            if key == 'C06':
                check((action['original'], action['updated']) == (1, 2), 'Process list reload')
            else:
                check('unavailable' in action['response'], key)
            check(result['projection'] and len(result['images']) == 2, key)
            references.extend(result['images'])
        else:
            check('unavailable' in result['refusal'] and result['request'] in result['childFrames'], key)
    check(commands['C08']['results']['starts'] == 1, 'Service invocation count')
    check(commands['C15']['results']['savedColorMatch'], 'Saved sample color')
    check(all(commands[k]['results']['menuClosed'] for k in ('C08', 'C15')), 'Menu shutdown')

    copies = facts['installations']
    check([c['installation'] for c in copies] == list(range(1, 11)), 'Installation count')
    check(all(c['remaining'] == 0 and c['temporaryCopyRemoved'] for c in copies), 'Teardown')
    check([c['installation'] for c in copies if c['success']] == [1, 8, 9, 10], 'Successful attempts')
    check(set(facts['groups']) == {'bundled', 'views', 'guards', 'color'}, 'Run groups')
    for group, trial in facts['groups'].items():
        copy = copies[trial['installation'] - 1]
        check(copy['success'] and copy['group'] == group, group)
        check(trial['packaged'] == facts['groups']['bundled']['packaged'], 'Build drift')
        check(len(trial['sessions']) == (2 if group == 'bundled' else 1), group)
        if group != 'bundled':
            check(all(trial['temporaryStorage'].values()), 'Storage boundary')
        for session in trial['sessions']:
            check(session['processesObserved'] > 0 and session['processesRemaining'] == 0, 'Process cleanup')
            check(session['focusCounts'] == [0, 0], 'Unexpected window focus')
            check(not session['consoleErrors'] and not session['pageErrors'], 'Unexpected error')
            check(session['shutdownConsole'] == ['Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING'], 'Shutdown')

    screens = facts['screens']
    names = {pic['file'] for pic in screens}
    check(len(screens) == len(names) == len(references) == 11 and names == set(references), 'Capture references')
    report = (folder / 'report.md').read_text()
    check({f.name for f in folder.glob('*.png')} == names, 'Capture list')
    for pic in screens:
        name = pic['file']
        check(re.fullmatch(r'[a-z-]+\.png', name) and f'({name})' in report, name)
        image = folder / name
        check(image.is_file() and not image.is_symlink(), name)
        data = image.read_bytes()
        check(len(data) == pic['bytes'] and digest(data) == pic['sha256'], name)
        check(data[:8] == b'\x89PNG\r\n\x1a\n' and data[12:16] == b'IHDR', name)
        check(list(struct.unpack('>II', data[16:24])) == pic['pixels'] == [3024, 1898], name)
        check(pic['geometry'] == [1512, 949, 2] and pic['route'] == 'dist/launcher.html', name)
        check(pic['mode'] == 'dark' and pic['skin'] is None and pic['text'], name)
    check(digest(raw) == '78590eaac2f2f16035c2b75345c70196e8cd638829ca9e08d7bc84870cbf6037', 'Signed-build record changed')
    print('Verified 15 command outcomes, 11 screenshots, five app sessions and ten removals.')


if __name__ == '__main__':
    verify(Path(__file__).resolve().parent)
