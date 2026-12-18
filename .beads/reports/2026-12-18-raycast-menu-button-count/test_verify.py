"""Offline regression checks for the menu timing report."""
from pathlib import Path
import json
import runpy
import unittest

ROOT = Path(__file__).parent
verifier = runpy.run_path(str(ROOT / 'verify.py'))


class ComparisonTests(unittest.TestCase):
    def setUp(self):
        self.studies = json.loads((ROOT / 'result.json').read_text())['studies']
        self.paced = self.studies[2]['runs']

    def test_paired_differences(self):
        verifier['verify'](self.studies)
        stats = verifier['summarize']('paced', self.paced)['paired']['64-8']
        self.assertEqual(stats['longestPauseMs'], dict(median=161.867, positive=10))
        self.assertEqual(stats['wallMs'], dict(median=-173.216, positive=0))
        self.assertEqual(sum(t['sampledBreaks'] for t in self.paced), 260)

    def test_missing_launch(self):
        self.paced.pop()
        with self.assertRaisesRegex(ValueError, 'Incomplete experiment'):
            verifier['verify'](self.studies)

    def test_changed_order(self):
        self.paced[0]['mode'], self.paced[1]['mode'] = self.paced[1]['mode'], self.paced[0]['mode']
        with self.assertRaisesRegex(ValueError, 'Position imbalance'):
            verifier['verify'](self.studies)

    def test_missing_callback(self):
        next(t for t in self.paced if t['mode'] == 8)['sampledBreaks'] -= 1
        with self.assertRaisesRegex(ValueError, 'Missing callback'):
            verifier['verify'](self.studies)

    def test_wrong_cpu_total(self):
        self.paced[0]['combinedCpuMs'] += 1
        with self.assertRaisesRegex(ValueError, 'CPU totals'):
            verifier['verify'](self.studies)

    def test_missing_peak(self):
        self.paced[0]['longestPauseMs'] = 0
        with self.assertRaisesRegex(ValueError, 'Peak'):
            verifier['verify'](self.studies)

    def test_different_build(self):
        self.studies[1]['bridge'] = 'other'
        with self.assertRaisesRegex(ValueError, 'Different bridge'):
            verifier['verify'](self.studies)


if __name__ == '__main__':
    unittest.main()
