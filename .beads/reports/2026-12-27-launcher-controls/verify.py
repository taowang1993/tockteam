"""Offline cross-check of the December 27 control review. No app or key events."""
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
RESULT = json.loads((HERE / 'results.json').read_bytes())
SOURCE = RESULT['source']


def git(*args):
    return subprocess.check_output(['git', '--no-replace-objects', '--no-lazy-fetch', *args],
                                   cwd=ROOT, timeout=40)


def historical(relative):
    return json.loads(git('show', SOURCE + ':.beads/reports/' + relative))


def need(truth, label):
    if not truth:
        raise ValueError(label)


def source_checks():
    need(SOURCE == 'a7ea1f5db5411e14a97ef1d4b98afe5ab4ff7e85', 'source')
    fixture = RESULT['fixture']
    need(git('rev-parse', fixture + '^^').decode().strip() == SOURCE and
         git('diff', '--name-only', SOURCE, fixture).decode().splitlines()
         == [(HERE / 'restart.mjs').relative_to(ROOT).as_posix()] and
         git('show', fixture + ':' + (HERE / 'restart.mjs').relative_to(ROOT).as_posix())
         == (HERE / 'restart.mjs').read_bytes(), 'restart fixture')
    need(RESULT['releaseApproved'] is False, 'release hold')
    for name, run in RESULT['runs'].items():
        need(run['code'] == 0 and run['stopped'] and run['removed'], name)
    tests = git('ls-tree', '-r', '--name-only', SOURCE, '--', 'tests').decode().splitlines()
    pattern = (r'^tests/(launcher|user-raycast)-.*(command-(alias|settings|shortcut|visibility)|'
               r'installed-command|extension-appearance|extension-icon|favorite-|settings-drafts|'
               r'build-(storage|recovery|activity)|shortcut-pause|extension-settings)')
    for name, match, passed in [('controls', pattern, 702), ('shortcuts', 'command-shortcut', 208)]:
        files = sorted(f for f in tests if f.endswith('.test.ts') and re.search(match, f))
        run = RESULT['runs'][name]
        need(len(files) == run['files'] and
             sha256(('\n'.join(files) + '\n').encode()).hexdigest() == run['namesSHA256'], name)
        need(run['totals'] == dict(tests=passed, **{'pass': passed}, fail=0, cancelled=0,
                                   skipped=0, todo=0), name)
    scope = [p for p in git('ls-tree', '-r', '--name-only', SOURCE, '--', 'src').decode().splitlines()
             if 'command-shortcut' in p]
    need(scope == RESULT['matchingSourceFiles'] and len(scope) == 13, 'source paths')
    obs = historical('2026-12-27-launcher-coverage/observations.json')['checks']
    need(set(RESULT['signed']) == {f'H{n}' for n in range(12, 18)}, 'shortcut coverage')
    for name, check in RESULT['signed'].items():
        need(all(check[k] == obs[name][k] for k in ('source', 'disposition', 'tier', 'record')), name)
        changes = git('diff', '--name-only', check['source'], SOURCE, '--', 'src').decode().splitlines()
        need(not set(scope).intersection(changes) and len(changes) == check['otherSourceFilesChanged'], name)


def signed_checks():
    first = historical('2026-12-17-raycast-mac-shortcut-conflict/physical.json')
    need(first['conflict']['status'] == 'Unavailable' and first['afterRelease']['status'] == 'Active'
         and first['afterRelease']['savedKeyUnchanged'] and first['afterRelease']['empty']
         and first['teardown']['exit'] == 0 and first['teardown']['allProcessGroupsRetired']
         and first['teardown']['testPathsRemoved'] and first['teardown']['shortcutAndOptionSpaceAvailable'],
         'conflict recovery')
    keyboard = historical('2026-12-24-launcher-keyboard/checks.json')
    keys = keyboard['shortcuts']
    for field, expected_exit in [('conflict', 1), ('silent', 1), ('menu', 0)]:
        item = keys[field]
        need(item['removed'] and item['exit'] == expected_exit and not item['rendererErrors'], field)
    for filename, status in [('01-not-set', 'Not Set'), ('02-unavailable', 'Unavailable'),
                             ('03-recovered', 'Active'), ('active-menu', 'Active'), ('active-no-view', 'Active')]:
        shot = keyboard['screenshots'][filename + '.png']
        image = git('show', SOURCE + ':.beads/reports/2026-12-24-launcher-keyboard/' + filename + '.png')
        need(sha256(image).hexdigest() == shot['sha256'] and shot['row']['status'] == status, filename)
    silent = keys['silent']
    need(silent['taps'] == 1 and silent['visible'] == [False] and silent['events'][-1]['success']
         and [e['type'] for e in silent['events']] == ['open', 'launching', 'ready', 'outcome'], 'silent')
    menu = keys['menu']
    e = menu['events']
    need(e[1]['session'] == e[6]['session'] == e[7]['session'] == e[8]['session'] != e[5]['session']
         and e[5]['success'] and e[6]['selected'] and e[8]['success']
         and e[8]['action'] == e[1]['handler'] and menu['available'] == dict(J=True, K=True, M=True), 'menu')
    folder = '2026-12-26-launcher-verification/'
    results = historical(folder + 'results.json')
    need(results['handsOn']['H13'] == dict(emptyFocused=3, cancel=True, reload=True, submissions=1), 'input')
    escape = results['physicalEscape']
    need(escape['escapes'] == 1 and escape['cleanSearch'] and escape['driverAction'] == 'none'
         and escape['timeline'][-2:] == [[19735, 'Escape', 'dialog', True], [19848, 'focus', 'search', True]], 'Esc')
    notification = historical(folder + 'followup.json')['banner']
    need(notification['deliveredCount'] == 1 and notification['historyRemoved'] and not notification['popup']
         and notification['reason'] == 'displayShared' and notification['keysRestored'], 'history')
    decisions = historical(folder + 'decisions.json')['outcomes']
    need(decisions['H16'] == 'visual-check-waived' and decisions['H08'] == 'skipped', 'exceptions')


if __name__ == '__main__':
    source_checks()
    signed_checks()
    print('Verified control test selections, restart fixture, H12–H17, five images and scope limits.')
    print('Historical evidence only. Release remains on hold.')
