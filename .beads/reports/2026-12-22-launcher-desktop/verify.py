"""Validate the recorded Desktop checks and screenshots without launching the app."""
from hashlib import sha256
import json
from pathlib import Path
import struct
import subprocess

SOURCE = '88786886de4775c2ed7380acf109f2aa9dd495a9'
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def verify(folder, root=ROOT):
    data = (folder / 'checks.json').read_bytes()
    record = json.loads(data)
    require(record['revision'] == SOURCE, 'Wrong source')
    paths = record['changes']
    diff = subprocess.check_output(
        ['git', '--no-lazy-fetch', 'diff', '--name-only', record['parent'], SOURCE], cwd=root
    ).decode().splitlines()
    require(len(paths) == 13 and sorted(paths) == diff, 'Changed file set')
    for path, expected in paths.items():
        raw = subprocess.check_output(['git', '--no-lazy-fetch', 'show', SOURCE + ':' + path], cwd=root)
        require(sha256(raw).hexdigest() == expected, path)

    require(len(record['regressions']) == 5 and
            sum(len(case['results']) for case in record['regressions']) == 7, 'Failing checks')
    ci = record['tests']['ci']
    require((ci['pass'], ci['skipped'], ci['fail']) == (7899, 49, 0), 'Root suite')
    require(record['tests']['focus']['pass'] == 231, 'Focused tests')
    require(all(test['exit'] == 0 for test in record['tests'].values()), 'Command status')
    require(record['beforeQuit'] == dict(draft=True, settings=True, discard=False,
                                         launcherNoHandler=True, prefsNoHandler=True), 'Original failure')
    attempts = record['prototypeRetirement']
    require(len(attempts) == 22 and sum(bool(a['accepted']) for a in attempts) == 2, 'Runs')
    require(all(a['removed'] and a['leftovers'] == 0 for a in attempts), 'Retired attempts')
    for name in ['captured', 'repeat']:
        run = record['after'][name]
        require(run['sourceFiles'] == {k: v for k, v in paths.items() if not k.startswith('scripts/')},
                'Source files tested')
        require(run['appExitCodes'] == [0, 0, 0] and run['toggleExits'] == 2 and
                run['quitEvents'] == 5 and run['unloadVetoes'] == 0, 'Quit sequence')
        require(run['retired'] and not run['leftovers'] and run['ownedProfile'] and
                run['mockKeychain'] and not run['realClipboard'], 'Cleanup and isolation')
        require(run['extendedOnly'] and run['focusChecks'] >= 40 and run['focusEvents'] == 0, 'Focus')
        require(record['supervisedReplacement'] and run['resetRequests'] == run['replacements'] == 1,
                'Supervised reset')
    require(record['after']['captured']['outputs'] == record['after']['repeat']['outputs'],
            'Compiled output drift')

    shots = record['images']
    expected = {'navy.png', 'light.png', 'search-before.png', 'search-after.png',
                'quit-settings.png', 'startup.png'}
    require(set(shots) == expected == {p.name for p in folder.glob('*.png')}, 'Capture list')
    for name, shot in shots.items():
        image = folder / name
        require(not image.is_symlink(), name)
        body = image.read_bytes()
        state = shot['state']
        require(sha256(body).hexdigest() == shot['sha256'] and body.startswith(b'\x89PNG\r\n\x1a\n'), name)
        require(list(struct.unpack('>II', body[16:24])) == shot['pixels'] == [3024, 1898] and
                state['geometry'] == [1512, 949, 2] and state['visible'] and not shot['errors'], name)
        require(state.get('mode', state.get('color')) == ('light' if name == 'light.png' else 'dark'), name)
        require(state['skin'] == ('tockteam-skin-navy' if name == 'navy.png' else None), name)
        if name == 'quit-settings.png':
            require(shot['route'] == 'workbench' and state['quit'] and state['discard'], name)
        elif name == 'startup.png':
            require(shot['route'] == '/tockcoder' and state['skip'] and state['hasModal'], name)
        else:
            require(shot['route'] == 'dist/launcher.html' and state['active'] == 'launcher-search', name)
            if name == 'search-before.png':
                require(state['footer'].endswith('file-search-folder.png'), name)
            else:
                require(state['footer'] == state['result'], name)
    require(shots['search-after.png']['state']['footer'].endswith('quick-formatter.png'), 'Search result')
    require(sha256(data).hexdigest() == '287d850e024543e20ebce3cce82d81887d0d7a1449461a27351154574bae3c61', 'Evidence digest')


if __name__ == '__main__':
    verify(HERE)
    print('Verified 13 source files, two Desktop runs, six screenshots and cleanup for 22 attempts.')
