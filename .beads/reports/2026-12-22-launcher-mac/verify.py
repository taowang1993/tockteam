"""Read the installed launcher receipts and check every published capture offline."""

import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess


def check(condition, description):
    if not condition:
        raise ValueError(description)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify_build(record, root):
    head = record["revision"]
    earlier = record["product"]
    check(head == "14e3a27ef8e198046d8b099e3faecf6a659167a1" and earlier == "88786886de4775c2ed7380acf109f2aa9dd495a9", "Revisions")

    def git(*args):
        return subprocess.check_output(["git", "-C", root, *args], timeout=25)

    tracked = git("diff", "--name-only", earlier, head, "--", ".", ":(exclude).beads/reports")
    check(set(tracked.decode().splitlines()) == set(record["changes"]) == {
        "scripts/launcher-packaged-smoke.mjs", "scripts/launcher-packaged-smoke.d.mts",
        "tests/launcher-packaged.test.ts",
    }, "Product scope")
    for path, expected in record["changes"].items():
        check(digest(git("show", f"{head}:{path}")) == expected, path)
    tests = record["tests"]
    check(tests["red"]["fail"] == tests["green"]["pass"] == 2, "Regression")
    for name, case in tests.items():
        check(case["exit"] == (1 if name == "red" else 0), name)
        if "tests" in case:
            check(case["tests"] == case["pass"] + case["skipped"] + case["fail"], name)
            check(case["fail"] == (2 if name == "red" else 0), name)
    check(tests["ci"]["pass"] == 7901 and tests["ci"]["skipped"] == 49, "Source suite")
    item = record["installed"]
    matrix = item["matrix"]
    check(item["source"] == matrix["head"] == head and item["architecture"] == "arm64", "Installed source")
    check(item["signature"] == "adhoc" and item["reportSha256"] == matrix["reportSha256"], "Local report")
    check(item["assetCount"] == 66 and item["noticesVerified"], "Resources")
    check(item["searchId"] == "ueli-local:Base64Conversion", "Search")
    check(item["reinstallReady"] and item["rollbackRecovered"], "Recovery")
    check(item["shortcutDelivered"] and item["appCount"] == 1, "Activation")
    check(item["cleanup"] == dict(processTreesGone=True, temporaryInstallRemoved=True, smokeRootRemoved=True), "Cleanup")
    check(len(matrix["pass"]) == 12 and len(matrix["required"]) == 15, "Platform counts")
    check(sum(k.startswith("Windows:") for k in matrix["required"]) == 7, "Windows count")
    check(sum(k.startswith("Linux:") for k in matrix["required"]) == 8, "Linux count")
    check(all(k.startswith("macOS:") for k in matrix["pass"]), "Mac scope")
    check(set(matrix["negative"]) == {"second-instance", "process-count", "missing-asset",
                                     "missing-cleanup", "revision"}, "Rejection cases")
    inventory = json.loads((root / ".beads/reports/2026-12-21-raycast-acceptance-review/review.json").read_bytes())
    ids = [r["catalogId"] for r in inventory["checks"] if r["id"].startswith("I")]
    check(ids == matrix["pass"] + matrix["required"], "Installation inventory")


def verify(folder, root=None):
    raw = (folder / 'checks.json').read_bytes()
    record = json.loads(raw)
    facts = record["commands"]
    root = Path(__file__).resolve().parents[3] if root is None else root
    verify_build(record, root)
    check(facts["archive"] == record["installed"]["archive"], "Package identity")
    check(facts['source'] == '14e3a27ef8e198046d8b099e3faecf6a659167a1', 'Tested source')
    check(facts['platform'] == 'macOS arm64' and facts['signature'] == 'ad hoc', 'Package identity')
    check(facts['archive'] == 'cbd0016e334b0bb27cf552cd27ee1e692b1dba0c2c0c635aaf303e19f19c739f', 'Archive digest')
    path = '.beads/reports/2026-12-21-raycast-acceptance-review/review.json'
    check(facts['inventory'] == path, 'Inventory path')
    inventory = (root / path).read_bytes()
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
    check([c['installation'] for c in copies] == list(range(1, len(copies) + 1)), 'Installation count')
    check(all(c['remaining'] == 0 and c['temporaryCopyRemoved'] for c in copies), 'Teardown')
    check([c['installation'] for c in copies if c['success']] == sorted(g['installation'] for g in facts['groups'].values()), 'Successful attempts')
    check(len(copies) == 5 and copies[0].get('launches') == 0 and not copies[0]['success']
          and copies[0]['group'] == 'bundled' and copies[0]['reason'] == 'Previous archive pin', 'Bundled retry')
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
            check(session['launchFlagsAsserted'] and isinstance(session['finalRootSampleHasArguments'], bool), 'Launch evidence')
            check(session['focusCounts'] == [0, 0], 'Unexpected window focus')
            check(not session['consoleErrors'] and not session['pageErrors'], 'Unexpected error')
            check(session['shutdownConsole'] in ([], ['Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING']), 'Shutdown')

    sessions = [session for group in facts['groups'].values() for session in group['sessions']]
    check(sum(s['finalRootSampleHasArguments'] for s in sessions) == 3, 'Process samples')
    check(sum(bool(s['shutdownConsole']) for s in sessions) == 5, 'Shutdown counts')
    screens = facts['screens']
    names = {pic['file'] for pic in screens}
    check(len(screens) == len(names) == len(references) == 11 and names == set(references), 'Capture references')
    report = (folder / 'report.md').read_text()
    changed = set(record['photosChanged'])
    check(changed == {'packaged-bundled-google-translate.png', 'packaged-bundled-kaomoji.png'}
          and not record['outcomesChanged'], 'Comparison with the previous Mac run')
    check(changed <= names and {f.name for f in folder.glob('*.png')} == changed, 'Capture list')
    for pic in screens:
        name = pic['file']
        check(re.fullmatch(r'[a-z-]+\.png', name), name)
        previous = '2026-12-22-launcher-commands'
        check(pic['location'] == ('here' if name in changed else previous), name)
        link = name if name in changed else f'../{previous}/{name}'
        image = folder / name if name in changed else root / '.beads' / 'reports' / previous / name
        check(f'({link})' in report, name)
        check(image.is_file() and not image.is_symlink(), name)
        data = image.read_bytes()
        check(len(data) == pic['bytes'] and digest(data) == pic['sha256'], name)
        check(data[:8] == b'\x89PNG\r\n\x1a\n' and data[12:16] == b'IHDR', name)
        check(list(struct.unpack('>II', data[16:24])) == pic['pixels'] == [3024, 1898], name)
        check(pic['geometry'] == [1512, 949, 2] and pic['route'] == 'dist/launcher.html', name)
        check(pic['mode'] == 'dark' and pic['skin'] is None and pic['text'], name)
    check(digest(raw) == 'fecca64324df99c98c3c55a6837cd04c1ff90f76185aeca9da4c918cfc1d92f1', 'Signed-build record changed')
    print('Verified 12 Mac installation checks, 15 command outcomes, 11 screenshots and five app sessions.')


if __name__ == '__main__':
    verify(Path(__file__).resolve().parent)
