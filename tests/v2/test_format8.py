"""L3 format 8 script / lock checks (pure): scriptcheck hook-ladder warnings, lock2brief clue gate, sheet real fps."""
import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'scripts', 'v2'))
import scriptcheck as S, lock2brief as L, sheet as SH


class T(unittest.TestCase):
    def test_concrete_noun_lines(self):
        w = S.format8_warnings('A giant spoon fell on the school.\nIt was the rule.\nMy sister was taken.')
        self.assertEqual([x for x in w if 'line 2' in x] != [], True); self.assertFalse(any('line 1' in x for x in w))

    def test_stakes_by_10s(self):
        early = 'My sister was taken by the bell.\n' + 'word ' * 40
        late = 'The bell rang loud.\n' + 'stone ' * 40 + '\nMy sister was taken.'
        self.assertFalse(any('stakes' in x for x in S.format8_warnings(early)))
        self.assertTrue(any('stakes word' in x for x in S.format8_warnings(late)))

    def test_clue_gate(self):
        md = '| # | ≈t | Line | MUST SEE | clue |\n|---|---|---|---|---|\n| 1 | 0.0 | A bell. | bell | - |\n| 2 | 0:07 | A sock. | sock | odd sock on the bell |\n| 3 | 14 | Later. | x | late clue |\n'
        ok, _ = L.check_clue(L.row_starts(L.lock_rows(md)))
        self.assertTrue(ok)
        ok2, _ = L.check_clue(L.row_starts(L.lock_rows(md.replace('odd sock on the bell', '-'))))
        self.assertFalse(ok2)
        self.assertFalse(L.check_clue(L.row_starts(L.lock_rows('| # | t | Line |\n|---|---|---|\n| 1 | 0 | x |\n')))[0])

    def test_sheet_fps_from_spec(self):
        with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f: json.dump({'fps': 60}, f)
        self.assertEqual(SH.real_fps(None, f.name), 60.0); self.assertEqual(SH.real_fps(None, None), 30.0)


if __name__ == '__main__':
    unittest.main()
